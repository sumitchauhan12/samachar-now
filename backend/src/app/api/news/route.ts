import { NextRequest, NextResponse } from 'next/server';
import sql from '@/lib/db';

export const runtime = 'nodejs';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const category = req.nextUrl.searchParams.get('category') || 'all';
  const limit = Math.min(Number(req.nextUrl.searchParams.get('limit') || '25'), 50);

  try {
    const rows = await sql`
      SELECT
        id, url, category, title, title_hindi, summary_hindi,
        source, published_at, created_at
      FROM articles
      WHERE category = ${category}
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
