/**
 * "विस्तार से": in-depth explainers for the most widely reported stories.
 *
 * Built only from the publishers' own articles about that story (2–3 of them),
 * never from model knowledge, and held to the same deterministic checks as
 * briefs (every number must be in a source, no speculation, no verbatim copy).
 */
import { getDb } from './db';
import { fetchArticle } from './extract';
import { callGroqJson } from './groq';
import { detectSensitivity, validateDeep, type DeepCandidate, SUICIDE_HELPLINE_LINE } from './guardrails';
import type { SourceRef } from './refresh';
import { storyTokens, sameStory } from './cluster';

/** At most this many explainers per rolling 24h, and at least this gap between them. */
const DEEP_PER_DAY = 6;
const MIN_GAP_HOURS = 1.5;

function prompt(title: string, sources: { source: string; body: string }[], sensitive: string[]): string {
  return `आप एक अनुभवी हिंदी समाचार संपादक हैं। नीचे एक ही खबर पर ${sources.length} अलग-अलग प्रकाशकों के लेख हैं।
इनसे "विस्तार से" नाम का 450-600 शब्दों का गहरा, व्याख्यात्मक लेख लिखें, जो पाठक को पूरी तस्वीर समझाए — क्या हुआ, क्यों अहम है, पृष्ठभूमि, किसने क्या कहा और अहम आंकड़े।

नियम:
1. केवल नीचे दिए लेखों में लिखे तथ्य। अपनी जानकारी, अनुमान, भविष्यवाणी या राय बिल्कुल नहीं।
2. 4 से 6 खंड, हर खंड का छोटा शीर्षक। जैसे: "क्या हुआ", "पूरा घटनाक्रम", "पृष्ठभूमि", "किसने क्या कहा", "अहम आंकड़े", "आम लोगों पर असर" — केवल वही जो स्रोतों में हो।
3. हर खंड 80-130 शब्द। कुल 450-600 शब्द — 400 शब्दों से कम बिल्कुल नहीं। स्रोतों की हर अहम जानकारी शामिल करें।
4. हर संख्या, तारीख, नाम और उद्धरण स्रोत से ही। जहाँ प्रकाशकों की बात अलग हो, लिखें "एक रिपोर्ट के अनुसार"।
5. आरोप को तथ्य न बनाएं; "शायद", "माना जा रहा है", "हो सकता है" जैसे शब्द नहीं।
6. शुद्ध, सरल देवनागरी हिंदी। स्रोत के वाक्य हूबहू कॉपी न करें।
${sensitive.map((s, i) => `${7 + i}. ${s}`).join('\n')}

यदि लेख अलग-अलग खबरों के हैं या तथ्य पर्याप्त नहीं हैं तो {"skip": true, "reason": "..."} लौटाएँ।
केवल JSON लौटाएँ: {"skip": false, "titleHindi": "...", "sections": [{"heading": "...", "text": "..."}]}

खबर: ${title.slice(0, 200)}

${sources.map((s, i) => `--- लेख ${i + 1} (${s.source}) ---\n${s.body.slice(0, 2600)}`).join('\n\n')}`;
}

export async function maybeWriteDeepRead(): Promise<string> {
  const db = getDb();
  const [stats] = (await db`
    SELECT COUNT(*)::int AS n, MAX(created_at) AS last FROM articles
    WHERE kind = 'deep' AND status = 'published' AND created_at > NOW() - INTERVAL '24 hours'`) as
    { n: number; last: string | null }[];
  if (stats.n >= DEEP_PER_DAY) return 'daily quota reached';
  if (stats.last && Date.now() - Date.parse(stats.last) < MIN_GAP_HOURS * 3600_000) return 'too soon';

  // Most-confirmed recent brief without an explainer (or a failed attempt) yet
  const [brief] = (await db`
    SELECT b.id, b.title, b.title_hindi, b.category, b.image_url, b.sources, b.source_count
    FROM articles b
    WHERE b.kind = 'brief' AND b.status = 'published' AND b.source_count >= 2
      AND b.created_at > NOW() - INTERVAL '18 hours'
      AND NOT EXISTS (SELECT 1 FROM articles d WHERE d.url = 'deep:' || b.id::text)
    ORDER BY b.source_count DESC, b.created_at DESC
    LIMIT 1`) as {
      id: string; title: string; title_hindi: string; category: string;
      image_url: string | null; sources: SourceRef[]; source_count: number;
    }[];
  if (!brief) return 'no multi-source story';

  // Only copies that are clearly the same story (stricter than the feed's grouping),
  // so an explainer never blends a neighbouring story in.
  const lead = storyTokens(brief.title);
  const tight = brief.sources.filter((s, i) => i === 0 || (!s.title || sameStory(lead, storyTokens(s.title), undefined, 0.35)));
  const pages = await Promise.all(tight.slice(0, 3).map(async (s) => ({
    source: s.source, body: (await fetchArticle(s.url))?.body ?? '',
  })));
  const usable = pages.filter((p) => p.body.length >= 400);
  const key = `deep:${brief.id}`;
  const reject = async (reason: string) => {
    await db`INSERT INTO articles (url, category, title, source, status, reject_reason, kind)
             VALUES (${key}, ${brief.category}, ${brief.title}, 'deep', 'rejected', ${reason}, 'deep')
             ON CONFLICT (url) DO NOTHING`;
    return `rejected: ${reason}`;
  };
  if (usable.length < 2) return reject('fewer than 2 readable sources');

  const combined = usable.map((p) => p.body).join('\n');
  const sens = detectSensitivity(`${brief.title} ${combined}`);
  const extra: string[] = [];
  if (sens.suicide) extra.push('आत्महत्या का तरीका या जगह का ब्यौरा न लिखें।');
  if (sens.sexualViolence || sens.minor) extra.push('पीड़ित या नाबालिग की पहचान बताने वाली कोई जानकारी न लिखें।');
  if (sens.communal) extra.push('किसी धर्म या समुदाय को दोष न दें; केवल आधिकारिक बयान।');

  // One corrective retry: tell the model exactly which check failed. The same checks
  // then apply in full — a retry never loosens them.
  const fixHint = (why: string): string => {
    if (why.startsWith('ungrounded numbers')) {
      return `पिछले प्रयास में ये संख्याएँ/साल थे जो किसी स्रोत लेख में नहीं हैं: ${why.split(':')[1]}. इन्हें हटाएँ; केवल स्रोतों में लिखी संख्याएँ।`;
    }
    if (why.startsWith('deep words')) return `पिछला प्रयास बहुत छोटा/लंबा था (${why}). कुल 450-600 शब्द लिखें।`;
    if (why === 'thin section') return 'हर खंड कम से कम 80 शब्दों का हो।';
    if (why === 'speculation') return '"शायद", "हो सकता है", "माना जा रहा है" जैसे शब्द बिल्कुल न लिखें।';
    if (why === 'copied verbatim') return 'स्रोत के वाक्य हूबहू न लिखें; अपने शब्दों में लिखें।';
    return `पिछला प्रयास इस जांच में असफल रहा: ${why}. इसे ठीक करें।`;
  };
  let out: (DeepCandidate & { skip?: boolean; reason?: string }) | null = null;
  let why: string | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const p = prompt(brief.title, usable, extra) + (attempt && why ? `\n\nसुधार ज़रूरी: ${fixHint(why)}` : '');
    const r = await callGroqJson(p, 2600);
    if (!r.ok) {
      if (r.retryAfterMs !== undefined || /^groq/.test(r.reason)) return `skipped: ${r.reason}`; // retry next run
      return reject(r.reason);
    }
    out = r.json as unknown as DeepCandidate & { skip?: boolean; reason?: string };
    if (out.skip) return reject(`model skip: ${out.reason ?? ''}`);
    why = validateDeep(out, `${brief.title} ${combined}`);
    if (!why) break;
  }
  if (why || !out) return reject(why ?? 'no output');

  let body = out.sections.map((s) => `## ${s.heading.trim()}\n${s.text.trim()}`).join('\n\n');
  if (sens.suicide) body += `\n\n${SUICIDE_HELPLINE_LINE}`;
  const teaser = out.sections[0].text.trim().split(/\s+/).slice(0, 55).join(' ') + '…';
  const usedSources = brief.sources.filter((s) => usable.some((u) => u.source === s.source));

  await db`
    INSERT INTO articles (url, category, title, title_hindi, summary_hindi, body_hindi, source,
                          image_url, status, kind, sources, source_count, published_at)
    VALUES (${key}, ${brief.category}, ${brief.title}, ${out.titleHindi.trim()}, ${teaser}, ${body},
            ${usedSources.map((s) => s.source).join(', ')}, ${brief.image_url}, 'published', 'deep',
            ${JSON.stringify(usedSources)}::text::jsonb, ${usedSources.length}, NOW())
    ON CONFLICT (url) DO NOTHING`;
  return `published deep for ${brief.id}`;
}
