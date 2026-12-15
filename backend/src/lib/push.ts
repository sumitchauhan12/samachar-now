/**
 * Daily digest: the most-confirmed fresh story, sent 3× a day via the Expo push service.
 * Sensitive stories (suicide, sexual violence, minors, communal) are never pushed.
 */
import { getDb, initSchema } from './db';
import { detectSensitivity } from './guardrails';

const EXPO_PUSH = 'https://exp.host/--/api/v2/push/send';
const SLOT_LABEL: Record<string, string> = { morning: 'सुबह की बड़ी खबर', noon: 'दोपहर की बड़ी खबर', evening: 'शाम की बड़ी खबर' };

export function slotForNow(d = new Date()): string {
  const istHour = (d.getUTCHours() + 5.5) % 24;
  return istHour < 11 ? 'morning' : istHour < 16 ? 'noon' : 'evening';
}

export async function sendDigest(): Promise<Record<string, unknown>> {
  await initSchema();
  const db = getDb();

  // Avoid double sends if a cron fires twice in one slot
  const [recent] = (await db`SELECT COUNT(*)::int AS n FROM push_log WHERE sent_at > NOW() - INTERVAL '3 hours'`) as { n: number }[];
  if (recent.n > 0) return { skipped: 'sent in last 3h' };

  const candidates = (await db`
    SELECT a.id, a.title_hindi, a.summary_hindi, a.title, a.source_count
    FROM articles a
    WHERE a.status = 'published' AND a.kind = 'brief' AND a.report_count = 0
      AND a.created_at > NOW() - INTERVAL '8 hours'
      AND NOT EXISTS (SELECT 1 FROM push_log p WHERE p.article_id = a.id)
    ORDER BY a.source_count DESC, a.created_at DESC
    LIMIT 15`) as { id: string; title_hindi: string; summary_hindi: string; title: string; source_count: number }[];
  const pick = candidates.find((c) => {
    const s = detectSensitivity(`${c.title} ${c.title_hindi} ${c.summary_hindi}`);
    return !s.suicide && !s.sexualViolence && !s.minor && !s.communal;
  });
  if (!pick) return { skipped: 'no suitable story' };

  const tokens = ((await db`SELECT token FROM push_tokens`) as { token: string }[]).map((r) => r.token);
  if (!tokens.length) return { skipped: 'no subscribers', story: pick.id };

  const title = `📰 ${SLOT_LABEL[slotForNow()]}${pick.source_count >= 2 ? ` · ✓ ${pick.source_count} स्रोत` : ''}`;
  let sent = 0, errors = 0;
  const dead: string[] = [];
  for (let i = 0; i < tokens.length; i += 100) {
    const batch = tokens.slice(i, i + 100);
    const res = await fetch(EXPO_PUSH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(batch.map((to) => ({
        to, title, body: pick.title_hindi, channelId: 'digest', sound: null, priority: 'default',
        data: { articleId: pick.id },
      }))),
      signal: AbortSignal.timeout(20000),
    }).catch(() => null);
    if (!res?.ok) { errors += batch.length; continue; }
    const out = (await res.json()) as { data?: { status: string; details?: { error?: string } }[] };
    (out.data ?? []).forEach((t, j) => {
      if (t.status === 'ok') sent++;
      else { errors++; if (t.details?.error === 'DeviceNotRegistered') dead.push(batch[j]); }
    });
  }
  if (dead.length) await db`DELETE FROM push_tokens WHERE token = ANY(${dead})`;
  await db`INSERT INTO push_log (article_id, recipients, errors) VALUES (${pick.id}, ${sent}, ${errors})`;
  return { story: pick.id, title, sent, errors, removed: dead.length };
}
