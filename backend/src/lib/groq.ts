const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = 'llama-3.3-70b-versatile';

// Max 6 concurrent Groq calls to stay within free tier rate limits
const MAX_CONCURRENT = 6;

interface SummaryResult {
  titleHindi: string;
  summaryHindi: string;
}

async function summarizeOne(title: string, description: string): Promise<SummaryResult | null> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  const prompt = `You are a senior Hindi news journalist. Read the article and respond ONLY with valid JSON.

Article Title: ${title.slice(0, 300)}
Article Content: ${description.slice(0, 2000)}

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
- IGNORE any news outlet names (Jagran, Dainik Bhaskar, Live Hindustan, NDTV, etc.) that appear in the content — they are attribution markers, not part of the story
- Base the summary ONLY on the actual news event described in the title and content

Respond ONLY with the JSON object.`;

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
        max_tokens: 1000,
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
  const results: Array<SummaryResult | null> = new Array(articles.length).fill(null);
  let index = 0;

  async function worker() {
    while (index < articles.length) {
      const i = index++;
      results[i] = await summarizeOne(articles[i].title, articles[i].description);
    }
  }

  const workers = Array.from({ length: MAX_CONCURRENT }, worker);
  await Promise.all(workers);
  return results;
}
