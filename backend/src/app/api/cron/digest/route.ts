import { NextRequest, NextResponse } from 'next/server';
import { sendDigest } from '@/lib/push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Vercel Cron (GET) at ~8 AM, 1 PM and 7 PM India time. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    return NextResponse.json(await sendDigest());
  } catch (e) {
    console.error('digest', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
