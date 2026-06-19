const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
// llama-3.1-8b-instant: 131,072 TPM free tier (vs 6,000 for 70b).
// Each call ~800 tokens → ~160 safe calls/min. Sequential + 500ms gap ≈ 80 calls/min.
const MODEL = 'llama-3.1-8b-instant';
const DELAY_MS = 2000; // 30 RPM limit → 1 call per 2s

interface SummaryResult {
  titleHindi: string;
  summaryHindi: string;
}

async function summarizeOne(title: string, description: string): Promise<SummaryResult | null> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  const prompt = `You are a Hindi news journalist. Respond ONLY with valid JSON.

Title: ${title.slice(0, 200)}
Content: ${description.slice(0, 800)}

Return exactly:
{"titleHindi":"<Hindi headline in Devanagari, 8-12 words>","summaryHindi":"<4-5 sentence Hindi summary in Devanagari covering what happened, who, where, why and impact>"}

Rules: Pure Devanagari only. No English except proper nouns. Ignore outlet names like Jagran/NDTV in the content.`;

  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 600,
        response_format: { type: 'json_object' },
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const text: string = data?.choices?.[0]?.message?.content ?? '';
    const parsed = JSON.parse(text) as Partial<SummaryResult>;
    return {
      titleHindi: parsed.titleHindi?.trim() || title,
      summaryHindi: parsed.summaryHindi?.trim() || description.slice(0, 400),
    };
  } catch {
    return null;
  }
}

export async function summarizeBatch(
  articles: Array<{ title: string; description: string }>
): Promise<Array<SummaryResult | null>> {
  const results: Array<SummaryResult | null> = [];
  for (let i = 0; i < articles.length; i++) {
    results.push(await summarizeOne(articles[i].title, articles[i].description));
    if (i < articles.length - 1) {
      await new Promise(r => setTimeout(r, DELAY_MS));
    }
  }
  return results;
}
