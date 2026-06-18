export interface RawArticle {
  url: string;
  title: string;
  description: string;
  source: string;
  publishedAt: string | null;
  category: string;
}

const FEEDS: Record<string, string[]> = {
  all:           ['https://news.google.com/rss?hl=hi&gl=IN&ceid=IN:hi'],
  india:         ['https://news.google.com/rss/headlines/section/topic/NATION?hl=hi&gl=IN&ceid=IN:hi',
                  'https://ndtv.in/rss/latest',
                  'https://www.amarujala.com/rss/breaking-news.xml'],
  world:         ['https://news.google.com/rss/headlines/section/topic/WORLD?hl=hi&gl=IN&ceid=IN:hi'],
  sports:        ['https://news.google.com/rss/headlines/section/topic/SPORTS?hl=hi&gl=IN&ceid=IN:hi'],
  entertainment: ['https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=hi&gl=IN&ceid=IN:hi'],
  tech:          ['https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=hi&gl=IN&ceid=IN:hi'],
  business:      ['https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=hi&gl=IN&ceid=IN:hi'],
  health:        ['https://news.google.com/rss/headlines/section/topic/HEALTH?hl=hi&gl=IN&ceid=IN:hi'],
  uttarakhand:   ['https://news.google.com/rss/headlines/section/geo/Uttarakhand?hl=hi&gl=IN&ceid=IN:hi',
                  'https://www.amarujala.com/rss/uttarakhand.xml'],
};

// Decode HTML entities then strip all tags → plain text
function htmlToPlain(raw: string): string {
  return raw
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/gi, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Strip trailing " - Source Name" appended by Google News
function cleanTitle(title: string): string {
  return title.replace(/\s*[-–—]\s*[^-–—]{2,50}$/, '').trim();
}

// True if the description looks like a Google News HTML list (useless for summarization)
function isGoogleNewsHtmlDesc(text: string): boolean {
  // After decoding, Google News descriptions look like just the article title repeated
  // or very short (<80 chars) because there's no real body text
  return text.length < 80 || /^https?:\/\//.test(text);
}

function parseItems(xml: string, category: string, feedUrl: string): RawArticle[] {
  const items: RawArticle[] = [];
  const feedHost = new URL(feedUrl).hostname.replace(/^www\./, '');
  const blocks = xml.match(/<item>([\s\S]*?)<\/item>/g) ?? [];

  for (const block of blocks) {
    const rawTitle = block.match(/<title><!\[CDATA\[([^\]]+)\]\]><\/title>|<title>([^<]+)<\/title>/)?.[1]
      ?? block.match(/<title>([^<]+)<\/title>/)?.[1]
      ?? '';
    const link = block.match(/<link>([^<]+)<\/link>|<guid[^>]*>([^<]+)<\/guid>/)?.[1]
      ?? block.match(/<guid[^>]*>([^<]+)<\/guid>/)?.[1]
      ?? '';
    const rawDesc = block.match(/<description><!\[CDATA\[([^\]]+)\]\]><\/description>|<description>([^<]+)<\/description>/)?.[1]
      ?? block.match(/<description>([^<]+)<\/description>/)?.[1]
      ?? '';
    const pubDate = block.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1] ?? null;
    const source = block.match(/<source[^>]*>([^<]+)<\/source>/)?.[1]?.trim() || feedHost;

    const title = cleanTitle(htmlToPlain(rawTitle));
    const desc  = htmlToPlain(rawDesc);
    const url   = link.trim();

    if (title.length < 15 || !url.startsWith('http')) continue;
    if (/sponsored|advertisement|प्रायोजित/i.test(title)) continue;

    // If description is useless (Google News HTML list), fall back to title so
    // Groq still gets something meaningful to summarize
    const usableDesc = isGoogleNewsHtmlDesc(desc) ? title : desc.slice(0, 2000);

    items.push({
      url,
      title,
      description: usableDesc,
      source,
      publishedAt: pubDate ? new Date(pubDate).toISOString() : null,
      category,
    });
  }
  return items;
}

export async function fetchAllCategories(): Promise<RawArticle[]> {
  const results: RawArticle[] = [];
  const seenUrls = new Set<string>();

  for (const [category, urls] of Object.entries(FEEDS)) {
    const categoryArticles: RawArticle[] = [];

    for (const feedUrl of urls) {
      try {
        const res = await fetch(feedUrl, {
          headers: { 'User-Agent': 'SamacharGram/1.0' },
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) continue;
        const xml = await res.text();
        const items = parseItems(xml, category, feedUrl);
        categoryArticles.push(...items);
      } catch {}
    }

    const seenTitles = new Set<string>();
    let count = 0;
    for (const item of categoryArticles) {
      if (seenUrls.has(item.url)) continue;
      const titleKey = item.title.split(/\s+/).slice(0, 5).join(' ').toLowerCase();
      if (seenTitles.has(titleKey)) continue;
      seenTitles.add(titleKey);
      seenUrls.add(item.url);
      results.push(item);
      if (++count >= 25) break;
    }
  }

  return results;
}
