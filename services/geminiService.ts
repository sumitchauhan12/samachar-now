import AsyncStorage from '@react-native-async-storage/async-storage';

const GEMINI_CACHE_KEY = 'gemini_v3_';
// Set your Gemini API key in .env as EXPO_PUBLIC_GEMINI_API_KEY
const API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '';
const MODEL = 'gemini-2.0-flash-lite';
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`;

interface SummaryResult {
  titleHindi: string;
  summaryHindi: string;
}

// Rate-limit guard: max 10 in-flight at once
let inFlight = 0;
const MAX_CONCURRENT = 8;
const queue: Array<() => void> = [];

function acquireSlot(): Promise<void> {
  return new Promise((resolve) => {
    if (inFlight < MAX_CONCURRENT) {
      inFlight++;
      resolve();
    } else {
      queue.push(() => {
        inFlight++;
        resolve();
      });
    }
  });
}

function releaseSlot() {
  inFlight = Math.max(0, inFlight - 1);
  const next = queue.shift();
  if (next) next();
}

export async function summarizeInHindi(
  title: string,
  description: string,
  articleId: string
): Promise<SummaryResult> {
  const cacheKey = GEMINI_CACHE_KEY + articleId;

  // Return from cache if available
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) return JSON.parse(cached) as SummaryResult;
  } catch {}

  // Fallback if no API key
  if (!API_KEY) {
    return buildFallback(title, description);
  }

  await acquireSlot();
  try {
    const cleanDesc = description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1500);
    const cleanTitle = title.replace(/<[^>]+>/g, '').trim();

    const prompt = `You are a professional Hindi news editor for a mobile news app like Inshorts.

Given the following English/Hindi news:
Title: ${cleanTitle}
Details: ${cleanDesc}

Provide a JSON response with:
1. "titleHindi": A punchy Hindi headline (max 12 words, clear and impactful)
2. "summaryHindi": A Hindi summary in EXACTLY 60 words — informative, simple language, no jargon

Rules:
- Write in clean, modern Hindi (avoid archaic words)
- Be factual and neutral
- Exactly 60 words for summaryHindi (count carefully)
- titleHindi should capture the key news angle

Respond ONLY with valid JSON: {"titleHindi":"...","summaryHindi":"..."}`;

    const body = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 400,
        responseMimeType: 'application/json',
      },
    };

    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.text();
      console.warn('Gemini error:', res.status, err.slice(0, 200));
      return buildFallback(title, description);
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

    // Extract JSON from response
    const jsonMatch = text.match(/\{[\s\S]*?\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]) as Partial<SummaryResult>;
        const result: SummaryResult = {
          titleHindi: parsed.titleHindi?.trim() || cleanTitle,
          summaryHindi: parsed.summaryHindi?.trim() || cleanDesc.slice(0, 300),
        };
        await AsyncStorage.setItem(cacheKey, JSON.stringify(result));
        return result;
      } catch {}
    }

    return buildFallback(title, description);
  } catch (err) {
    console.warn('Gemini fetch failed:', err);
    return buildFallback(title, description);
  } finally {
    releaseSlot();
  }
}

function buildFallback(title: string, description: string): SummaryResult {
  const cleanDesc = description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  // Trim to roughly 60 words
  const words = cleanDesc.split(/\s+/).slice(0, 60);
  return {
    titleHindi: title.replace(/<[^>]+>/g, '').trim(),
    summaryHindi: words.join(' '),
  };
}
