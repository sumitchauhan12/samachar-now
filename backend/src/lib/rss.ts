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
  'thehindu.com':         'The Hindu',
  'indianexpress.com':    'Indian Express',
  'theprint.in':          'The Print',
  'scroll.in':            'Scroll',
  'ndtv.com':             'NDTV',
  'ndtv.in':              'NDTV Hindi',
  'sports.ndtv.com':      'NDTV Sports',
  'amarujala.com':        'Amar Ujala',
  'hindustantimes.com':   'Hindustan Times',
  'livemint.com':         'Mint',
  'thewire.in':           'The Wire',
  'feeds.feedburner.com': 'NDTV',
};

// Most Indian news sites (The Hindu, Indian Express, NDTV, etc.) geo-block
// or rate-limit Vercel's US servers (IAD1). Google News RSS aggregates those
// same publishers but serves from globally accessible CDN — verified working.
// Direct feeds kept only for outlets confirmed reachable from US IPs.
// No "all" category — /api/news?category=all queries across all categories.
const FEEDS: Record<string, string[]> = {
  india: [
    'https://news.google.com/rss/headlines/section/geo/India?hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/headlines/section/geo/India?hl=hi&gl=IN&ceid=IN:hi',
    'https://theprint.in/category/india/feed/',
    'https://thewire.in/feed',
  ],
  world: [
    'https://news.google.com/rss/headlines/section/topic/WORLD_NEWS?hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/headlines/section/topic/WORLD_NEWS?hl=hi&gl=IN&ceid=IN:hi',
    'https://theprint.in/category/world/feed/',
  ],
  sports: [
    'https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/headlines/section/topic/SPORTS?hl=hi&gl=IN&ceid=IN:hi',
    'https://theprint.in/sport/feed/',
  ],
  entertainment: [
    'https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=hi&gl=IN&ceid=IN:hi',
    'https://scroll.in/reel/feed',
  ],
  tech: [
    'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=hi&gl=IN&ceid=IN:hi',
    'https://theprint.in/science/feed/',
  ],
  business: [
    'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=hi&gl=IN&ceid=IN:hi',
    'https://theprint.in/economy/feed/',
  ],
  health: [
    'https://news.google.com/rss/headlines/section/topic/HEALTH?hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/headlines/section/topic/HEALTH?hl=hi&gl=IN&ceid=IN:hi',
  ],
  uttarakhand: [
    'https://www.amarujala.com/rss/uttarakhand.xml',
    'https://news.google.com/rss/headlines/section/geo/Uttarakhand?hl=hi&gl=IN&ceid=IN:hi',
  ],
};

// Decode HTML entities then strip all tags → plain text
export function htmlToPlain(raw: string): string {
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
export function cleanTitle(title: string): string {
  return title.replace(/\s+[-–—]\s*[^-–—]{2,50}$/, '').trim();
}

// Descriptions that are just a URL or too short carry no real content
export function isUselessDesc(text: string): boolean {
  return text.length < 80 || /^https?:\/\//.test(text);
}

function resolveSource(block: string, feedHost: string): string {
  const fromTag = block.match(/<source[^>]*>([^<]+)<\/source>/)?.[1]?.trim();
  const raw = fromTag || feedHost;
  return SOURCE_NAMES[raw] ?? SOURCE_NAMES[feedHost] ?? raw;
}

export function parseItems(xml: string, category: string, feedUrl: string): RawArticle[] {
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
  // Fetch ALL categories and ALL feeds concurrently (not sequentially) so the
  // total wall-clock time is bounded by the single slowest feed, not N×slowest.
  const categoryResults = await Promise.all(
    Object.entries(FEEDS).map(async ([category, urls]) => {
      const perFeed = await Promise.all(
        urls.map(async (feedUrl) => {
          try {
            const res = await fetch(feedUrl, {
              headers: { 'User-Agent': 'SamacharGram/1.0 (+https://samacharapp.in)' },
              signal: AbortSignal.timeout(6000),
            });
            if (!res.ok) return [] as RawArticle[];
            return parseItems(await res.text(), category, feedUrl);
          } catch {
            return [] as RawArticle[];
          }
        })
      );

      // Round-robin across feeds so every source gets representation.
      // Per-category dedup only — same URL can appear in multiple categories.
      const MAX = 30;
      const perFeedCap = Math.max(3, Math.ceil(MAX / Math.max(perFeed.length, 1)));
      const seenUrls = new Set<string>();
      const seenTitles = new Set<string>();
      const selected: RawArticle[] = [];

      for (const feedItems of perFeed) {
        let feedCount = 0;
        for (const item of feedItems) {
          if (selected.length >= MAX || feedCount >= perFeedCap) break;
          if (seenUrls.has(item.url)) continue;
          const titleKey = item.title.split(/\s+/).slice(0, 5).join(' ').toLowerCase();
          if (seenTitles.has(titleKey)) continue;
          seenTitles.add(titleKey);
          seenUrls.add(item.url);
          selected.push(item);
          feedCount++;
        }
      }
      return selected;
    })
  );

  return categoryResults.flat();
}
