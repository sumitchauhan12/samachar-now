import { NextRequest, NextResponse } from 'next/server';
import { getDb, initSchema } from '@/lib/db';
import { fetchAllCategories } from '@/lib/rss';
import { summarizeBatch } from '@/lib/groq';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const auth = req.headers.get('authorization');
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const forceFlush = searchParams.get('flush') === '1';

  try {
    await initSchema();
    const db = getDb();

    // Purge any rows whose summary still contains un-decoded HTML entities.
    let purged = 0;
    try {
      const result = await db`
        DELETE FROM articles
        WHERE summary_hindi LIKE '%&lt;%'
           OR summary_hindi LIKE '%&gt;%'
           OR title_hindi   LIKE '%&lt;%'
      `;
      purged = (result as unknown as { count: number }).count ?? 0;
    } catch { /* non-fatal */ }

    // flush=1: wipe all articles so next insert is a clean repopulation
    if (forceFlush) {
      try { await db`TRUNCATE TABLE articles`; } catch { /* non-fatal */ }
    }

    const allArticles = await fetchAllCategories();
    // Debug: count per category and source to diagnose feed issues
    const debug: Record<string, Record<string, number>> = {};
    for (const a of allArticles) {
      debug[a.category] = debug[a.category] ?? {};
      debug[a.category][a.source] = (debug[a.category][a.source] ?? 0) + 1;
    }
    if (allArticles.length === 0) {
      return NextResponse.json({ message: 'No articles fetched', inserted: 0, purged, debug });
    }
    const urls = allArticles.map(a => a.url);
    const existing = await db`
      SELECT url FROM articles WHERE url = ANY(${urls})
    `;
    const existingUrls = new Set((existing as { url: string }[]).map(r => r.url));

    const newArticles = allArticles.filter(a => !existingUrls.has(a.url));
    if (newArticles.length === 0) {
      return NextResponse.json({ message: 'No new articles', inserted: 0 });
    }

    const summaries = await summarizeBatch(
      newArticles.map(a => ({ title: a.title, description: a.description }))
    );

    let inserted = 0;
    let skipped = 0;
    for (let i = 0; i < newArticles.length; i++) {
      const article = newArticles[i];
      const summary = summaries[i];
      // Drop articles Groq couldn't translate — never store English fallback
      if (!summary) { skipped++; continue; }
      // Verify the title is actually in Devanagari (catches model responding in English)
      if (!/[अ-ह]/.test(summary.titleHindi)) { skipped++; continue; }
      try {
        await db`
          INSERT INTO articles (url, category, title, title_hindi, summary_hindi, source, published_at)
          VALUES (
            ${article.url},
            ${article.category},
            ${article.title},
            ${summary.titleHindi},
            ${summary.summaryHindi},
            ${article.source},
            ${article.publishedAt}
          )
          ON CONFLICT (url) DO NOTHING
        `;
        inserted++;
      } catch {}
    }

    // Prune: keep only latest 30 per category
    await db`
      DELETE FROM articles
      WHERE id IN (
        SELECT id FROM (
          SELECT id, ROW_NUMBER() OVER (PARTITION BY category ORDER BY created_at DESC) AS rn
          FROM articles
        ) ranked
        WHERE rn > 100
      )
    `;

    return NextResponse.json({
      message: 'Refresh complete',
      fetched: allArticles.length,
      new: newArticles.length,
      inserted,
      skipped,
      purged,
      debug,
    });
  } catch (err) {
    console.error('Refresh error:', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
