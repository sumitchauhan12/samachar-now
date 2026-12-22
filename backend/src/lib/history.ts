/**
 * "आज का इतिहास": events that happened on today's date, from Wikipedia's
 * curated "On this day" feed (CC BY-SA, credited in the app with a link),
 * translated to Hindi. The model only translates — the year comes from
 * Wikipedia's data, and every number in the Hindi text must exist in the
 * English original. India-related events are picked first.
 */
import { getDb } from './db';
import { callGroqJson } from './groq';
import { devanagariRatio, countWords, ungroundedNumbers } from './guardrails';

export interface HistoryItem {
  year: number;
  textHindi: string;
  textEnglish: string;
  wikiUrl: string | null;
  imageUrl: string | null;
}

interface WikiEvent {
  text: string;
  year: number;
  pages?: { content_urls?: { desktop?: { page?: string } }; thumbnail?: { source?: string } }[];
}

const INDIA_RE = /\b(India|Indian|Delhi|Mumbai|Bombay|Calcutta|Kolkata|Madras|Chennai|Gandhi|Nehru|Bengal|Punjab|Kashmir|Bangalore|Bengaluru|Hyderabad|Mughal|Bharat|ISRO|Sikh|Hindu|Hindi|Uttarakhand|Himalaya|Ganges|Goa|Kerala|Rajasthan|Gujarat|Maharashtra|Bihar|Assam|Lucknow|Agra|Varanasi)\b/;
const ITEMS_PER_DAY = 8;
const INDIA_TARGET = 4;
const WIKI_UA = 'SamacharGram/1.2 (+https://sumitchauhan12.github.io/samachar-now/)';

/** "MM-DD" for today in India. */
export function istDayKey(d = new Date()): string {
  const ist = new Date(d.getTime() + 5.5 * 3600_000);
  return `${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`;
}

export function pickEvents(selected: WikiEvent[], events: WikiEvent[], births: WikiEvent[]): WikiEvent[] {
  const ok = (e: WikiEvent) => e?.text && Number.isFinite(e.year) && e.text.length < 400;
  const india = [...selected, ...events, ...births.map((b) => ({ ...b, text: `Birth of ${b.text}` }))]
    .filter((e) => ok(e) && INDIA_RE.test(e.text));
  const picked: WikiEvent[] = [];
  const has = (e: WikiEvent) => picked.some((p) => p.text === e.text || (p.year === e.year && p.text.slice(0, 40) === e.text.slice(0, 40)));
  for (const e of india) { if (picked.length >= INDIA_TARGET) break; if (!has(e)) picked.push(e); }
  for (const e of selected.filter(ok)) { if (picked.length >= ITEMS_PER_DAY) break; if (!has(e)) picked.push(e); }
  for (const e of events.filter(ok)) { if (picked.length >= ITEMS_PER_DAY) break; if (!has(e)) picked.push(e); }
  return picked.sort((a, b) => b.year - a.year);
}

export function validateHistoryText(hindi: string, english: string, year: number): string | null {
  if (!hindi || countWords(hindi) < 5 || countWords(hindi) > 70) return 'length';
  if (devanagariRatio(hindi) < 0.6) return 'not Hindi';
  if (/शायद|संभवतः|माना जाता है कि|हो सकता है/.test(hindi)) return 'speculation';
  const missing = ungroundedNumbers(hindi, `${english} ${year}`);
  if (missing.length) return `ungrounded ${missing.join(',')}`;
  return null;
}

async function fetchWiki(day: string): Promise<{ selected: WikiEvent[]; events: WikiEvent[]; births: WikiEvent[] }> {
  const [mm, dd] = day.split('-');
  const res = await fetch(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/all/${mm}/${dd}`, {
    headers: { 'User-Agent': WIKI_UA },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`wikipedia http ${res.status}`);
  const j = await res.json();
  return { selected: j.selected ?? [], events: j.events ?? [], births: j.births ?? [] };
}

/** Make sure today's history list exists. Returns a short status string. */
export async function ensureHistoryDay(day: string): Promise<string> {
  const db = getDb();
  const have = (await db`SELECT 1 FROM history_days WHERE day = ${day}`) as unknown[];
  if (have.length) return 'exists';

  const wiki = await fetchWiki(day);
  const events = pickEvents(wiki.selected, wiki.events, wiki.births);
  if (!events.length) return 'no events';

  const prompt = `नीचे विकिपीडिया की "इतिहास में आज" घटनाएँ अंग्रेज़ी में हैं। हर एक का सरल, शुद्ध हिंदी में 1-2 वाक्यों में अनुवाद करें।
नियम: केवल अनुवाद — कोई नई जानकारी, व्याख्या या राय न जोड़ें। साल न लिखें (वह अलग दिखाया जाएगा)। नाम देवनागरी में लिखें।
केवल JSON लौटाएँ: {"items": [{"i": 0, "textHindi": "..."}]}

${events.map((e, i) => `${i}. ${e.text}`).join('\n')}`;

  const r = await callGroqJson(prompt, 1500);
  if (!r.ok) return `groq: ${r.reason}`;
  const out = (r.json as { items?: { i: number; textHindi: string }[] }).items ?? [];
  const items: HistoryItem[] = [];
  for (const o of out) {
    const e = events[o.i];
    if (!e) continue;
    if (validateHistoryText(o.textHindi?.trim(), e.text, e.year)) continue;
    const page = e.pages?.[0];
    items.push({
      year: e.year,
      textHindi: o.textHindi.trim(),
      textEnglish: e.text,
      wikiUrl: page?.content_urls?.desktop?.page ?? null,
      imageUrl: page?.thumbnail?.source ?? null,
    });
  }
  if (items.length < 3) return `too few valid (${items.length})`;
  items.sort((a, b) => b.year - a.year);
  await db`INSERT INTO history_days (day, items) VALUES (${day}, ${JSON.stringify(items)}::text::jsonb)
           ON CONFLICT (day) DO NOTHING`;
  return `created ${items.length}`;
}

export async function getHistoryDay(day: string): Promise<HistoryItem[] | null> {
  const db = getDb();
  const [row] = (await db`SELECT items FROM history_days WHERE day = ${day}`) as { items: HistoryItem[] }[];
  return row?.items ?? null;
}
