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

    const prompt = `You are a senior Hindi news journalist at a credible publication.
Your summaries are read by busy professionals—prioritize accuracy and substance over entertainment.

Article Title: ${cleanTitle}
Article Content: ${cleanDesc}

Return JSON with exactly two fields:
{
  "titleHindi": "Clear, compelling Hindi headline in Devanagari (10-16 words, journalistic tone)",
  "summaryHindi": "Factual Hindi summary in Devanagari script"
}

CRITICAL RULES for summaryHindi:

STRUCTURE (Answer the 5 W's):
- क्या (What): State the main event/news clearly
- किसने (Who): Name key people/organizations involved
- कब (When): Include date/time if relevant
- कहाँ (Where): State location/region
- क्यों (Why): Explain reasons/context if available

CONTENT REQUIREMENTS:
- Write 5-7 complete, journalistic sentences
- Target 150-200 words
- Cite specific numbers/quotes if available in article
- Include factual impact or next steps if mentioned

LANGUAGE RULES:
- Pure Devanagari Hindi — no English words except proper nouns and numbers
- NO vague adjectives: avoid "बहुत", "काफी", "कुछ", "लगभग" (too vague for news)
- NO speculation, predictions, or opinions
- NO emotional language — stick to facts
- Conversational but professional tone
- Flowing paragraph format — no bullets, no lists, no numbered points

QUALITY CHECK:
- If article seems like clickbait/gossip/entertainment, summarize factual parts only
- If insufficient factual content, return minimal summary
- Always verify: Does this sound like something The Wire or The Print would publish?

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
  // Take first 400 characters instead of splitting words — preserves Devanagari ligatures
  const summaryText = description.trim().slice(0, 400);
  return {
    titleHindi: title.trim(),
    summaryHindi: summaryText,
  };
}
