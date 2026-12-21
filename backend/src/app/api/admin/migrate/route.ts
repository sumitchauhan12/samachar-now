import { NextRequest, NextResponse } from 'next/server';
import { ensureSchema, getLegacyDb, getSupabaseDb } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * One-off, re-runnable copy of SamacharGram's tables from the old shared Neon
 * database into its own Supabase database. Existing rows are skipped, so it
 * can be run again after the cut-over to pick up anything written in between.
 * Protected by CRON_SECRET. Remove once the move is done.
 */
const TABLES: { name: string; key: string; serial?: string }[] = [
  { name: 'articles', key: 'id' },
  { name: 'history_days', key: 'day' },
  { name: 'push_tokens', key: 'token' },
  { name: 'push_log', key: 'id', serial: 'push_log_id_seq' },
  { name: 'reports', key: 'id', serial: 'reports_id_seq' },
];
const BATCH = 300;

export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const from = getLegacyDb();
  const to = getSupabaseDb();
  await ensureSchema(to, true);

  const result: Record<string, { source: number; copied: number; target: number }> = {};
  for (const t of TABLES) {
    const [{ n: source }] = await from(`SELECT COUNT(*)::int AS n FROM ${t.name}`);
    let copied = 0;
    for (let offset = 0; offset < source; offset += BATCH) {
      const rows = await from(`SELECT row_to_json(x) AS r FROM (SELECT * FROM ${t.name} ORDER BY ${t.key} LIMIT ${BATCH} OFFSET ${offset}) x`);
      if (!rows.length) break;
      const json = JSON.stringify(rows.map((r) => r.r));
      const ins = await to(
        `INSERT INTO ${t.name} SELECT * FROM jsonb_populate_recordset(NULL::${t.name},
           (SELECT CASE WHEN jsonb_typeof(v) = 'string' THEN (v #>> '{}')::jsonb ELSE v END FROM (SELECT $1::jsonb AS v) s))
         ON CONFLICT (${t.key}) DO NOTHING RETURNING 1`, [json]);
      copied += ins.length;
    }
    if (t.serial) {
      await to(`SELECT setval('${t.serial}', GREATEST((SELECT COALESCE(MAX(id), 0) FROM ${t.name}), 1))`);
    }
    const [{ n: target }] = await to(`SELECT COUNT(*)::int AS n FROM ${t.name}`);
    result[t.name] = { source, copied, target };
  }
  return NextResponse.json({ ok: true, result });
}
