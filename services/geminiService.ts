import AsyncStorage from '@react-native-async-storage/async-storage';

// Permanent cache prefix keyed to article URL — never bump this.
const CACHE_PREFIX = 'groq_perm_';

const API_KEY = process.env.EXPO_PUBLIC_GROQ_API_KEY ?? '';
const MODEL = 'llama-3.3-70b-versatile';
const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

interface SummaryResult {
  titleHindi: string;
  summaryHindi: string;
}

// Concurrency guard: max 6 in-flight at once (Groq free tier: ~30 req/min)
let inFlight = 0;
const MAX_CONCURRENT = 6;
const queue: Array<() => void> = [];

function acquireSlot(): Promise<void> {
  return new Promise((resolve) => {
    if (inFlight < MAX_CONCURRENT) {
      inFlight++;
      resolve();
    } else {
      queue.push(() => { inFlight++; resolve(); });
    }
  });
}

function releaseSlot() {
  inFlight = Math.max(0, inFlight - 1);
  const next = queue.shift();
  if (next) next();
}

function urlCacheKey(articleUrl: string): string {
  const stable = articleUrl
    .replace(/^https?:\/\//, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return CACHE_PREFIX + stable;
}

export async function summarizeInHindi(
  title: string,
  description: string,
  articleUrl: string
): Promise<SummaryResult> {
  const cacheKey = urlCacheKey(articleUrl);

  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) return JSON.parse(cached) as SummaryResult;
  } catch {}

  if (!API_KEY) return buildFallback(title, description);

  await acquireSlot();
  try {
    const cleanDesc = description.trim().slice(0, 2000);
    const cleanTitle = title.trim();

    const prompt = `You are a senior Hindi news journalist. Read the article and respond ONLY with valid JSON.

Article Title: ${cleanTitle}
Article Content: ${cleanDesc}

Return JSON with exactly two fields:
{
  "titleHindi": "Hindi headline in Devanagari script (10-16 words, compelling and clear)",
  "summaryHindi": "Hindi summary in Devanagari script"
}

RULES for summaryHindi:
- Write 6 to 8 complete, well-formed sentences
- Target 180 to 220 words total
- Cover: क्या हुआ, किसने किया, कहाँ हुआ, क्यों हुआ, क्या असर होगा, आगे क्या
- Pure Devanagari Hindi — no English words except proper nouns
- Flowing paragraph — no bullets, no numbers
- Simple conversational Hindi any Indian can understand

Respond ONLY with the JSON object.`;

    const body = {
      model: MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 1000,
      response_format: { type: 'json_object' },
    };

    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.text();
      console.warn('Groq error:', res.status, err.slice(0, 200));
      return buildFallback(title, description);
    }

    const data = await res.json();
    const text: string = data?.choices?.[0]?.message?.content ?? '';

    try {
      const parsed = JSON.parse(text) as Partial<SummaryResult>;
      const result: SummaryResult = {
        titleHindi: parsed.titleHindi?.trim() || cleanTitle,
        summaryHindi: parsed.summaryHindi?.trim() || cleanDesc.slice(0, 400),
      };
      await AsyncStorage.setItem(cacheKey, JSON.stringify(result));
      return result;
    } catch {}

    return buildFallback(title, description);
  } catch (err) {
    console.warn('Groq fetch failed:', err);
    return buildFallback(title, description);
  } finally {
    releaseSlot();
  }
}

function buildFallback(title: string, description: string): SummaryResult {
  return {
    titleHindi: title.trim(),
    summaryHindi: description.trim().split(/\s+/).slice(0, 100).join(' '),
  };
}
