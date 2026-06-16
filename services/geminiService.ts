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
    const cleanDesc = description.trim().slice(0, 1500);
    const cleanTitle = title.trim();

    const prompt = `आप एक हिंदी समाचार संपादक हैं जो एक मोबाइल न्यूज़ ऐप के लिए काम करते हैं।

नीचे दिए समाचार को पढ़ें:
शीर्षक: ${cleanTitle}
विवरण: ${cleanDesc}

निम्नलिखित JSON में उत्तर दें:
1. "titleHindi": एक प्रभावशाली हिंदी शीर्षक (अधिकतम 12 शब्द)
2. "summaryHindi": हिंदी में सारांश — ठीक 60 शब्द

महत्वपूर्ण नियम:
- सारांश पूरी तरह हिंदी (देवनागरी) में लिखें
- अंग्रेज़ी शब्द केवल व्यक्तियों के नाम, जगहों के नाम, या संगठनों के नाम के लिए ही उपयोग करें
- बाकी सभी शब्द हिंदी में — "but", "and", "is", "the", "for" जैसे अंग्रेज़ी शब्द बिल्कुल नहीं
- सरल, स्पष्ट भाषा — कठिन शब्द नहीं
- तथ्यों पर आधारित, निष्पक्ष
- summaryHindi में ठीक 60 शब्द गिनें

केवल JSON में उत्तर दें: {"titleHindi":"...","summaryHindi":"..."}`;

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
  // description is already plain text (cleaned in newsService), just trim to 60 words
  const words = description.trim().split(/\s+/).slice(0, 60);
  return {
    titleHindi: title.trim(),
    summaryHindi: words.join(' '),
  };
}
