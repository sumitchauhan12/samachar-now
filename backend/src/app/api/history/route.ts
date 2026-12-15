import { NextRequest, NextResponse } from 'next/server';
import { initSchema } from '@/lib/db';
import { ensureHistoryDay, getHistoryDay, istDayKey } from '@/lib/history';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** GET /api/history?day=MM-DD (default: today in India) → "आज का इतिहास" list. */
export async function GET(req: NextRequest) {
  const day = req.nextUrl.searchParams.get('day') || istDayKey();
  if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(day)) {
    return NextResponse.json({ error: 'day must be MM-DD' }, { status: 400 });
  }
  try {
    await initSchema();
    let items = await getHistoryDay(day);
    if (!items) {
      const status = await ensureHistoryDay(day);
      items = await getHistoryDay(day);
      if (!items) {
        return NextResponse.json({ day, items: [], status }, { headers: { 'Cache-Control': 'no-store' } });
      }
    }
    return NextResponse.json(
      { day, items, attribution: 'Wikipedia (CC BY-SA 4.0)' },
      { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } }
    );
  } catch (err) {
    console.error('history error', err);
    return NextResponse.json({ error: 'Failed to load history' }, { status: 500 });
  }
}
