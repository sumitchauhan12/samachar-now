import type { Sensitivity } from './guardrails';

const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
// llama-3.1-8b-instant / llama-3.3-70b-versatile were shut down by Groq on 16 Aug 2026,
// which silently froze the feed. Override with GROQ_MODEL in Vercel env
// (e.g. openai/gpt-oss-120b for better Hindi) if your Groq rate limits allow it.
const MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
const IS_REASONING = /gpt-oss|qwen3/i.test(MODEL);
export const GROQ_DELAY_MS = Number(process.env.GROQ_DELAY_MS || 2000); // free tier ≈ 30 RPM

export type SummaryOutcome =
  | { ok: true; titleHindi: string; summaryHindi: string }
  | { ok: false; reason: string; retryAfterMs?: number };

/** Groq 429 bodies say e.g. "Please try again in 7.36s" or "in 1m2.5s". */
export function parseRetryAfterMs(body: string, header: string | null): number {
  const h = Number(header);
  if (Number.isFinite(h) && h > 0) return h * 1000;
  const m = body.match(/try again in (?:(\d+)m)?([\d.]+)s/i);
  if (m) return (Number(m[1] ?? 0) * 60 + Number(m[2])) * 1000;
  return 10_000;
}

function buildPrompt(title: string, sourceText: string, s: Sensitivity): string {
  const extra: string[] = [];
  if (s.suicide) {
    extra.push('यह खबर आत्महत्या से जुड़ी है: तरीका, जगह का ब्यौरा या "सुसाइड नोट" की बातें बिल्कुल न लिखें। सनसनीखेज़ शब्द न लिखें।');
  }
  if (s.sexualViolence || s.minor) {
    extra.push('पीड़ित/पीड़िता या किसी नाबालिग का नाम, पता, स्कूल, परिवार के सदस्यों के नाम या कोई भी पहचान बताने वाली जानकारी बिल्कुल न लिखें (कानूनन मना है)।');
  }
  if (s.communal) {
    extra.push('किसी धर्म या समुदाय का नाम लेकर दोष न दें; केवल पुलिस/प्रशासन के आधिकारिक बयान लिखें। भड़काऊ शब्द न लिखें।');
  }

  return `आप एक अनुभवी हिंदी समाचार संपादक हैं जो Inshorts जैसी 60 शब्दों की खबर लिखते हैं।
केवल नीचे दिए गए "स्रोत लेख" में लिखे तथ्यों का उपयोग करें। बाहर से कोई जानकारी, अनुमान या राय न जोड़ें।

नियम:
1. शीर्षक: 8-14 शब्द, सीधा और तथ्यात्मक, कोई क्लिकबेट या विस्मयादिबोधक चिह्न नहीं।
2. सारांश: 50-65 शब्द (70 से ज़्यादा बिल्कुल नहीं), 3-4 वाक्य। क्या हुआ, किसके साथ, कहाँ, कब — जो स्रोत में हो।
3. हर संख्या, तारीख, नाम और उद्धरण स्रोत से ही लें। जो स्रोत में नहीं है, वह न लिखें।
4. आरोप को तथ्य की तरह न लिखें: "पुलिस के अनुसार", "आरोप है कि" जैसे शब्द रखें।
5. "शायद", "हो सकता है", "माना जा रहा है" जैसे अनुमान वाले शब्द और अपनी राय न लिखें।
6. शुद्ध देवनागरी हिंदी। अंग्रेज़ी केवल नामों के लिए।
7. स्रोत के वाक्य हूबहू कॉपी न करें — अपने शब्दों में लिखें।
${extra.map((e, i) => `${8 + i}. ${e}`).join('\n')}

यदि स्रोत में एक से ज़्यादा अलग-अलग खबरें हैं, स्रोत अधूरा है, यह विज्ञापन/राशिफल/वीडियो गैलरी है, या तथ्य स्पष्ट नहीं हैं, तो {"skip": true, "reason": "<कारण>"} लौटाएँ।

केवल JSON लौटाएँ:
{"skip": false, "titleHindi": "...", "summaryHindi": "..."}

मूल शीर्षक: ${title.slice(0, 250)}

स्रोत लेख:
${sourceText.slice(0, 1800)}`;
}

export type GroqJson =
  | { ok: true; json: Record<string, unknown> }
  | { ok: false; reason: string; retryAfterMs?: number };

/** One JSON-mode chat call. 429s come back with retryAfterMs so callers can back off. */
export async function callGroqJson(prompt: string, maxTokens = 600): Promise<GroqJson> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return { ok: false, reason: 'GROQ_API_KEY missing' };
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        // reasoning models spend tokens thinking before the JSON answer
        max_tokens: IS_REASONING ? maxTokens + 600 : maxTokens,
        ...(IS_REASONING ? { reasoning_effort: 'low' } : {}),
        response_format: { type: 'json_object' },
      }),
      signal: AbortSignal.timeout(45000),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      if (res.status === 429) {
        return {
          ok: false,
          reason: `groq rate limited: ${body.match(/"message":\s*"([^"]{0,160})/)?.[1] ?? ''}`,
          retryAfterMs: parseRetryAfterMs(body, res.headers.get('retry-after')),
        };
      }
      return { ok: false, reason: `groq http ${res.status} ${body.slice(0, 120)}` };
    }
    const data = await res.json();
    const text: string = data?.choices?.[0]?.message?.content ?? '';
    return { ok: true, json: JSON.parse(text) };
  } catch (e) {
    return { ok: false, reason: `groq error: ${String(e).slice(0, 80)}` };
  }
}

export async function summarize(
  title: string,
  sourceText: string,
  sensitivity: Sensitivity
): Promise<SummaryOutcome> {
  const r = await callGroqJson(buildPrompt(title, sourceText, sensitivity), 600);
  if (!r.ok) return r;
  const parsed = r.json as { skip?: boolean; reason?: string; titleHindi?: string; summaryHindi?: string };
  if (parsed.skip) return { ok: false, reason: `model skip: ${parsed.reason ?? ''}` };
  if (!parsed.titleHindi || !parsed.summaryHindi) return { ok: false, reason: 'empty output' };
  return { ok: true, titleHindi: parsed.titleHindi.trim(), summaryHindi: parsed.summaryHindi.trim() };
}
