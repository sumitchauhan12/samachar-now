export interface RawArticle {
  url: string;
  title: string;
  description: string;
  source: string;
  publishedAt: string | null;
  category: string;
}

// Display names keyed by what appears in Google News <source> tags
const SOURCE_NAMES: Record<string, string> = {
  'The Hindu':          'The Hindu',
  'The Indian Express': 'Indian Express',
  'Indian Express':     'Indian Express',
  'PTI':                'PTI',
  'Press Trust of India': 'PTI',
  'Reuters':            'Reuters',
  'Bloomberg':          'Bloomberg',
  'Bloomberg.com':      'Bloomberg',
  'thehindu.com':       'The Hindu',
  'indianexpress.com':  'Indian Express',
};

// Google News site-search feeds for quality English-language sources.
// Direct publisher RSS is geo-blocked from Vercel's US servers (IAD1).
// Site-search feeds route through Google's CDN and attribute the original
// publisher via the RSS <source> tag.
// Uttarakhand uses Amar Ujala direct (confirmed reachable from US IPs)
// as a regional supplement only — kept to a single feed.
const FEEDS: Record<string, string[]> = {
  india: [
    'https://news.google.com/rss/search?q=site:thehindu.com+india&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=site:indianexpress.com+india&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=PTI+india+national&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=Reuters+india+national&hl=en-IN&gl=IN&ceid=IN:en',
  ],
  world: [
    'https://news.google.com/rss/search?q=site:thehindu.com+international+world&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=site:indianexpress.com+world&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=Reuters+world+international&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=Bloomberg+india+world&hl=en-IN&gl=IN&ceid=IN:en',
  ],
  sports: [
    'https://news.google.com/rss/search?q=site:thehindu.com+sports+cricket&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=site:indianexpress.com+sports&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=PTI+cricket+sports+india&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=Reuters+india+cricket+sports&hl=en-IN&gl=IN&ceid=IN:en',
  ],
  entertainment: [
    'https://news.google.com/rss/search?q=site:thehindu.com+entertainment+cinema&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=site:indianexpress.com+entertainment+bollywood&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=PTI+bollywood+film+india&hl=en-IN&gl=IN&ceid=IN:en',
  ],
  tech: [
    'https://news.google.com/rss/search?q=site:thehindu.com+technology&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=site:indianexpress.com+technology&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=Reuters+india+technology&hl=en-IN&gl=IN&ceid=IN:en',
  ],
  business: [
    'https://news.google.com/rss/search?q=site:thehindu.com+economy+business&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=site:indianexpress.com+economy&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=Reuters+india+economy+business&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=Bloomberg+india+economy&hl=en-IN&gl=IN&ceid=IN:en',
  ],
  health: [
    'https://news.google.com/rss/search?q=site:thehindu.com+health+medicine&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=site:indianexpress.com+health&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=PTI+india+health+medical&hl=en-IN&gl=IN&ceid=IN:en',
  ],
  uttarakhand: [
    'https://www.amarujala.com/rss/uttarakhand.xml',
    'https://news.google.com/rss/search?q=Uttarakhand+news&hl=en-IN&gl=IN&ceid=IN:en',
  ],
};

// Known news outlet names that appear as bare text in Google News cluster
// descriptions ("Headline Source Another headline Source2"). Truncate the
// description at the first occurrence so Groq gets clean article text.
const CLUSTER_SOURCE_RE = /\b(Jagran|Dainik Bhaskar|Live Hindustan|Amar Ujala|Navbharat Times|ABP News|Aaj Tak|AajTak|NDTV|Hindustan Times|The Hindu|Indian Express|Times of India|India Today|News18|PTI|Reuters|Bloomberg|The Print|Scroll|The Wire|Zee News|Republic|ANI)\b/;

function stripClusterDesc(text: string): string {
  const m = CLUSTER_SOURCE_RE.exec(text);
  // Only truncate if a source name appears mid-text (not at the start)
  if (m && m.index > 40) return text.slice(0, m.index).trim();
  return text;
}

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
    const rawDescPlain = htmlToPlain(rawDesc);
    // Strip Google News cluster attribution ("...text Jagran Another story...")
    const desc = stripClusterDesc(rawDescPlain);
    const url  = link.trim();

    if (title.length < 15 || !url.startsWith('http')) continue;
    if (/sponsored|advertisement|प्रायोजित/i.test(title)) continue;

    // When description is useless (URL-only or too short), fall back to title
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
