import { NextRequest, NextResponse } from 'next/server';
import { runRefresh } from '@/lib/refresh';
import { tryAcquireRefreshLock } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  return !!secret && req.headers.get('authorization') === `Bearer ${secret}`;
}

async function handle(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    // Shared lock with the on-demand refresh in /api/news so runs never overlap.
    if (!(await tryAcquireRefreshLock())) {
      return NextResponse.json({ message: 'Refresh already running', published: 0, skipped: 'locked' });
    }
    return NextResponse.json(await runRefresh());
  } catch (err) {
    console.error('Refresh error:', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// GitHub Actions calls POST; Vercel Cron calls GET (both send Bearer CRON_SECRET).
export const POST = handle;
export const GET = handle;
