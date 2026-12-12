import { NextRequest, NextResponse } from 'next/server';
import { getDb, initSchema } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const REASONS = new Set(['wrong_info', 'offensive', 'misleading_title', 'other']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** In-app "report this summary" — required by Play's AI-generated content policy. */
export async function POST(req: NextRequest) {
  let body: { articleId?: string; reason?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Bad JSON' }, { status: 400 });
  }
  const { articleId, reason } = body;
  if (!articleId || !UUID_RE.test(articleId) || !reason || !REASONS.has(reason)) {
    return NextResponse.json({ error: 'Invalid report' }, { status: 400 });
  }
  try {
    await initSchema();
    const db = getDb();
    await db`INSERT INTO reports (article_id, reason) VALUES (${articleId}, ${reason})`;
    await db`UPDATE articles SET report_count = report_count + 1 WHERE id = ${articleId}`;
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Report error:', err);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
