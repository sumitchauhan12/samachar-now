import { NextRequest, NextResponse, after } from 'next/server';
import { getDb, initSchema, HIDE_AFTER_REPORTS, tryAcquireRefreshLock } from '@/lib/db';
import { runRefresh } from '@/lib/refresh';
import { CATEGORY_IDS } from '@/lib/sources';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Long enough for an on-demand refresh scheduled with after() to finish.
export const maxDuration = 300;

/** If the newest story is older than this, opening the app triggers a background refresh. */
const STALE_AFTER_MIN = 40;

export async function GET(req: NextRequest) {
  const category = req.nextUrl.searchParams.get('category') || 'all';
  if (category !== 'all' && category !== 'deep' && !(CATEGORY_IDS as readonly string[]).includes(category)) {
    return NextResponse.json({ error: 'Unknown category' }, { status: 400 });
  }
  const rawLimit = Number(req.nextUrl.searchParams.get('limit') || '50');
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(Math.floor(rawLimit), 100)) : 50;

  try {
    await initSchema();
    const db = getDb();
    // Only grounded, validated, un-flagged summaries are ever served.
    const rows = category === 'all'
      ? await db`
          WITH ranked AS (
            SELECT id, url, category, title, title_hindi, summary_hindi, source,
                   published_at, created_at, image_url, sources, source_count, kind,
                   ROW_NUMBER() OVER (PARTITION BY category ORDER BY created_at DESC) AS rn
            FROM articles
            WHERE status = 'published' AND kind = 'brief' AND report_count < ${HIDE_AFTER_REPORTS}
          )
          SELECT id, url, category, title, title_hindi, summary_hindi, source,
                 published_at, created_at, image_url, sources, source_count, kind
          FROM ranked
          WHERE rn <= 10
          ORDER BY COALESCE(published_at, created_at) DESC
          LIMIT ${limit}`
      : category === 'deep'
      ? await db`
          SELECT id, url, category, title, title_hindi, summary_hindi, body_hindi, source,
                 published_at, created_at, image_url, sources, source_count, kind
          FROM articles
          WHERE status = 'published' AND kind = 'deep' AND report_count < ${HIDE_AFTER_REPORTS}
          ORDER BY created_at DESC
          LIMIT ${limit}`
      : await db`
          SELECT id, url, category, title, title_hindi, summary_hindi, source,
                 published_at, created_at, image_url, sources, source_count, kind
          FROM articles
          WHERE status = 'published' AND kind = 'brief' AND report_count < ${HIDE_AFTER_REPORTS}
            AND category = ${category}
          ORDER BY COALESCE(published_at, created_at) DESC
          LIMIT ${limit}`;

    await maybeRefreshInBackground(db);

    return NextResponse.json({ articles: rows }, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=900' },
    });
  } catch (err) {
    console.error('DB error:', err);
    return NextResponse.json({ error: 'Failed to fetch articles' }, { status: 500 });
  }
}

/**
 * Self-healing freshness: scheduled cron (GitHub) is unreliable, so any app
 * request that finds the feed stale kicks off one refresh after the response
 * is sent. The DB lock guarantees at most one run at a time.
 */
async function maybeRefreshInBackground(db: ReturnType<typeof getDb>) {
  try {
    const [row] = (await db`
      SELECT EXTRACT(EPOCH FROM (NOW() - MAX(created_at))) / 60 AS age_min
      FROM articles WHERE status = 'published' AND kind = 'brief'`) as { age_min: number | null }[];
    const age = row?.age_min == null ? Infinity : Number(row.age_min);
    if (age < STALE_AFTER_MIN) return;
    if (!(await tryAcquireRefreshLock())) return;
    after(async () => {
      try {
        const r = await runRefresh();
        console.log('On-demand refresh:', JSON.stringify({ published: r.published, rejected: r.rejected }));
      } catch (e) {
        console.error('On-demand refresh failed:', e);
      }
    });
  } catch (e) {
    console.error('Freshness check failed:', e);
  }
}
