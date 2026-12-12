import { NextRequest, NextResponse } from 'next/server';
import { getDb, initSchema, HIDE_AFTER_REPORTS } from '@/lib/db';
import { CATEGORY_IDS } from '@/lib/sources';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const category = req.nextUrl.searchParams.get('category') || 'all';
  if (category !== 'all' && !CATEGORY_IDS.includes(category)) {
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
                   published_at, created_at, image_url,
                   ROW_NUMBER() OVER (PARTITION BY category ORDER BY created_at DESC) AS rn
            FROM articles
            WHERE status = 'published' AND report_count < ${HIDE_AFTER_REPORTS}
          )
          SELECT id, url, category, title, title_hindi, summary_hindi, source,
                 published_at, created_at, image_url
          FROM ranked
          WHERE rn <= 8
          ORDER BY COALESCE(published_at, created_at) DESC
          LIMIT ${limit}`
      : await db`
          SELECT id, url, category, title, title_hindi, summary_hindi, source,
                 published_at, created_at, image_url
          FROM articles
          WHERE status = 'published' AND report_count < ${HIDE_AFTER_REPORTS}
            AND category = ${category}
          ORDER BY COALESCE(published_at, created_at) DESC
          LIMIT ${limit}`;

    return NextResponse.json({ articles: rows }, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=900' },
    });
  } catch (err) {
    console.error('DB error:', err);
    return NextResponse.json({ error: 'Failed to fetch articles' }, { status: 500 });
  }
}
