import { NextRequest, NextResponse } from 'next/server';
import { getDb, initSchema } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const category = req.nextUrl.searchParams.get('category') || 'all';
  const limit = Math.min(Number(req.nextUrl.searchParams.get('limit') || '50'), 100);

  try {
    await initSchema();
    const db = getDb();
    // Only return articles whose Hindi title contains Devanagari script —
    // this filters out articles where Groq translation failed (fell back to English).
    // For "all": balance across categories (≤8 per category) so one region
    // (e.g. uttarakhand) doesn't flood the feed.
    const rows = category === 'all'
      ? await db`
          WITH ranked AS (
            SELECT id, url, category, title, title_hindi, summary_hindi,
                   source, published_at, created_at,
                   ROW_NUMBER() OVER (PARTITION BY category ORDER BY created_at DESC) AS rn
            FROM articles
            WHERE title_hindi ~ '[अ-ह]'
          )
          SELECT id, url, category, title, title_hindi, summary_hindi,
                 source, published_at, created_at
          FROM ranked
          WHERE rn <= 8
          ORDER BY created_at DESC
          LIMIT ${limit}
        `
      : await db`
          SELECT id, url, category, title, title_hindi, summary_hindi,
                 source, published_at, created_at
          FROM articles
          WHERE category = ${category}
            AND title_hindi ~ '[अ-ह]'
          ORDER BY created_at DESC
          LIMIT ${limit}
        `;

    return NextResponse.json({ articles: rows }, {
      headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600' },
    });
  } catch (err) {
    console.error('DB error:', err);
    return NextResponse.json({ error: 'Failed to fetch articles' }, { status: 500 });
  }
}
