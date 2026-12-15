import { NextResponse } from 'next/server';
import { getDb, initSchema } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Freshness probe used by the monitoring workflow. 503 when the feed is stale. */
export async function GET() {
  try {
    await initSchema();
    const db = getDb();
    const rows = (await db`
      SELECT category, MAX(created_at) AS newest, COUNT(*)::int AS n
      FROM articles WHERE status = 'published'
      GROUP BY category`) as { category: string; newest: string; n: number }[];
    const newest = rows.reduce((m, r) => (r.newest > m ? r.newest : m), '');
    const ageHours = newest ? (Date.now() - Date.parse(newest)) / 3600_000 : Infinity;
    const ok = ageHours < 6;
    // In-depth explainer outcomes in the last 24h (published + rejection reasons), for tuning
    const deep = (await db`
      SELECT COALESCE(reject_reason, 'published') AS outcome, COUNT(*)::int AS n
      FROM articles WHERE kind = 'deep' AND created_at > NOW() - INTERVAL '24 hours'
      GROUP BY 1 ORDER BY 2 DESC`) as { outcome: string; n: number }[];
    return NextResponse.json(
      { ok, newest, ageHours: Math.round(ageHours * 10) / 10, categories: rows, deep },
      { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 503 });
  }
}
