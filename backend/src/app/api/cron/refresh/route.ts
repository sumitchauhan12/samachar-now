import { NextRequest, NextResponse } from 'next/server';
import sql, { initSchema } from '@/lib/db';
import { fetchAllCategories } from '@/lib/rss';
import { summarizeBatch } from '@/lib/groq';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  // Verify secret token so only GitHub Actions can trigger this
  const auth = req.headers.get('authorization');
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await initSchema();

    // Fetch all articles from RSS
    const allArticles = await fetchAllCategories();
    if (allArticles.length === 0) {
      return NextResponse.json({ message: 'No articles fetched', inserted: 0 });
    }

    // Find which URLs are already in the DB
    const urls = allArticles.map(a => a.url);
    const existing = await sql`
      SELECT url FROM articles WHERE url = ANY(${urls})
    `;
    const existingUrls = new Set(existing.map((r: { url: string }) => r.url));

    // Only process new articles
    const newArticles = allArticles.filter(a => !existingUrls.has(a.url));
    if (newArticles.length === 0) {
      return NextResponse.json({ message: 'No new articles', inserted: 0 });
    }

    // Summarize new articles in batches
    const summaries = await summarizeBatch(
      newArticles.map(a => ({ title: a.title, description: a.description }))
    );

    // Upsert to DB
    let inserted = 0;
    for (let i = 0; i < newArticles.length; i++) {
      const article = newArticles[i];
      const summary = summaries[i];
      try {
        await sql`
          INSERT INTO articles (url, category, title, title_hindi, summary_hindi, source, published_at)
          VALUES (
            ${article.url},
            ${article.category},
            ${article.title},
            ${summary?.titleHindi ?? article.title},
            ${summary?.summaryHindi ?? article.description.slice(0, 400)},
            ${article.source},
            ${article.publishedAt}
          )
          ON CONFLICT (url) DO NOTHING
        `;
        inserted++;
      } catch {}
    }

    // Prune: keep only latest 30 per category to stay lean
    await sql`
      DELETE FROM articles
      WHERE id IN (
        SELECT id FROM (
          SELECT id, ROW_NUMBER() OVER (PARTITION BY category ORDER BY created_at DESC) AS rn
          FROM articles
        ) ranked
        WHERE rn > 30
      )
    `;

    return NextResponse.json({
      message: 'Refresh complete',
      fetched: allArticles.length,
      new: newArticles.length,
      inserted,
    });
  } catch (err) {
    console.error('Refresh error:', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
