export interface RawArticle {
  url: string;
  title: string;
  description: string;
  source: string;
  publishedAt: string | null;
  category: string;
}

// Display names for feed hostnames
const SOURCE_NAMES: Record<string, string> = {
  'thehindu.com':      'The Hindu',
  'indianexpress.com': 'Indian Express',
  'theprint.in':       'The Print',
  'scroll.in':         'Scroll',
  'ndtv.com':          'NDTV',
  'ndtv.in':           'NDTV Hindi',
  'sports.ndtv.com':   'NDTV Sports',
  'amarujala.com':     'Amar Ujala',
  'bloomberg.com':     'Bloomberg',
};

// Quality outlets with real article excerpts in their RSS descriptions.
// Each feed is tried independently; failures are silently skipped.
const FEEDS: Record<string, string[]> = {
  all: [
    'https://www.thehindu.com/news/?service=rss',
    'https://indianexpress.com/feed/',
    'https://theprint.in/feed/',
    'https://scroll.in/feed',
  ],
  india: [
    'https://www.thehindu.com/news/national/?service=rss',
    'https://indianexpress.com/section/india/feed/',
    'https://theprint.in/category/india/feed/',
    'https://scroll.in/feed',
  ],
  world: [
    'https://www.thehindu.com/news/international/?service=rss',
    'https://indianexpress.com/section/world/feed/',
    'https://theprint.in/category/world/feed/',
  ],
  sports: [
    'https://www.thehindu.com/sport/?service=rss',
    'https://indianexpress.com/section/sports/feed/',
    'https://sports.ndtv.com/rss/all',
  ],
  entertainment: [
    'https://www.thehindu.com/entertainment/?service=rss',
    'https://indianexpress.com/section/entertainment/feed/',
    'https://scroll.in/art-culture/feed',
  ],
  tech: [
    'https://www.thehindu.com/sci-tech/?service=rss',
    'https://indianexpress.com/section/technology/feed/',
    'https://theprint.in/science/feed/',
  ],
  business: [
    'https://www.thehindu.com/business/?service=rss',
    'https://indianexpress.com/section/business/feed/',
    'https://theprint.in/economy/feed/',
  ],
  health: [
    'https://www.thehindu.com/sci-tech/health/?service=rss',
    'https://indianexpress.com/section/lifestyle/health/feed/',
  ],
  uttarakhand: [
    // Best regional sources for Uttarakhand
    'https://www.amarujala.com/rss/uttarakhand.xml',
    'https://news.google.com/rss/headlines/section/geo/Uttarakhand?hl=hi&gl=IN&ceid=IN:hi',
  ],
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

// Strip trailing " - Source Name" appended by Google News and some aggregators
function cleanTitle(title: string): string {
  return title.replace(/\s*[-–—]\s*[^-–—]{2,50}$/, '').trim();
}

// Descriptions that are just a URL or too short carry no real content
function isUselessDesc(text: string): boolean {
  return text.length < 80 || /^https?:\/\//.test(text);
}

function resolveSource(block: string, feedHost: string): string {
  const fromTag = block.match(/<source[^>]*>([^<]+)<\/source>/)?.[1]?.trim();
  const raw = fromTag || feedHost;
  return SOURCE_NAMES[raw] ?? SOURCE_NAMES[feedHost] ?? raw;
}

function parseItems(xml: string, category: string, feedUrl: string): RawArticle[] {
  const items: RawArticle[] = [];
  const feedHost = new URL(feedUrl).hostname.replace(/^www\./, '');
  const blocks = xml.match(/<item>([\s\S]*?)<\/item>/g) ?? [];

  for (const block of blocks) {
    const rawTitle =
      block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1] ??
      block.match(/<title>([^<]+)<\/title>/)?.[1] ?? '';
    const link =
      block.match(/<link>([^<]+)<\/link>/)?.[1] ??
      block.match(/<guid[^>]*>([^<]+)<\/guid>/)?.[1] ?? '';
    const rawDesc =
      block.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/)?.[1] ??
      block.match(/<description>([^<]+)<\/description>/)?.[1] ?? '';
    const pubDate = block.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1] ?? null;

    const title = cleanTitle(htmlToPlain(rawTitle));
    const desc  = htmlToPlain(rawDesc);
    const url   = link.trim();

    if (title.length < 15 || !url.startsWith('http')) continue;
    if (/sponsored|advertisement|प्रायोजित/i.test(title)) continue;

    // When description is useless (URL-only or too short), fall back to
    // title so Groq still receives meaningful text for summarisation
    const usableDesc = isUselessDesc(desc) ? title : desc.slice(0, 2000);

    items.push({
      url,
      title,
      description: usableDesc,
      source: resolveSource(block, feedHost),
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
          headers: { 'User-Agent': 'SamacharGram/1.0 (+https://samacharapp.in)' },
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) continue;
        const xml = await res.text();
        categoryArticles.push(...parseItems(xml, category, feedUrl));
      } catch {
        // Feed unavailable — skip silently
      }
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
