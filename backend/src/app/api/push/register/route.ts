import { NextRequest, NextResponse } from 'next/server';
import { getDb, initSchema } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TOKEN_RE = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$/;

/** App registers (enabled=true) or removes (enabled=false) its Expo push token. Nothing else is stored. */
export async function POST(req: NextRequest) {
  let body: { token?: unknown; enabled?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }); }
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  if (!TOKEN_RE.test(token)) return NextResponse.json({ error: 'bad token' }, { status: 400 });
  try {
    await initSchema();
    const db = getDb();
    if (body.enabled === false) {
      await db`DELETE FROM push_tokens WHERE token = ${token}`;
    } else {
      await db`INSERT INTO push_tokens (token) VALUES (${token})
               ON CONFLICT (token) DO UPDATE SET last_seen = NOW()`;
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('push register', e);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}
