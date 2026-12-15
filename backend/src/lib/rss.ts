/**
 * RSS parsing helpers. Pure functions — no network — so they are unit-testable.
 */

export interface RawArticle {
  url: string;
  title: string;
  description: string;
  source: string;
  publishedAt: string | null;
  category: string;
  imageUrl?: string;
}

// Display names for publishers, keyed by RSS <source> text or feed host.
const SOURCE_NAMES: Record<string, string> = {
  'The Hindu': 'The Hindu',
  'The Indian Express': 'Indian Express',
  'Indian Express': 'Indian Express',
  'PTI': 'PTI',
  'Press Trust of India': 'PTI',
  'Reuters': 'Reuters',
  'Bloomberg': 'Bloomberg',
  'Bloomberg.com': 'Bloomberg',
  'thehindu.com': 'The Hindu',
  'indianexpress.com': 'Indian Express',
  'amarujala.com': 'अमर उजाला',
  'feeds.bbci.co.uk': 'BBC हिंदी',
  'bbc.com': 'BBC हिंदी',
  'abplive.com': 'ABP न्यूज़',
  'aajtak.in': 'आज तक',
  'tv9hindi.com': 'TV9 भारतवर्ष',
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

function firstMatch(block: string, res: RegExp[]): string {
  for (const re of res) {
    const m = block.match(re);
    if (m?.[1]) return m[1];
  }
  return '';
}

export function parseItems(xml: string, category: string, feedUrl: string): RawArticle[] {
  const items: RawArticle[] = [];
  const feedHost = new URL(feedUrl).hostname.replace(/^www\./, '');
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/g) ?? [];

  for (const block of blocks) {
    const rawTitle = firstMatch(block, [
      /<title>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/title>/,
      /<title>([^<]+)<\/title>/,
    ]);
    const link = firstMatch(block, [
      /<link>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/link>/,
      /<link>([^<]+)<\/link>/,
      /<guid[^>]*>([^<]+)<\/guid>/,
    ]);
    const rawDesc = firstMatch(block, [
      /<description>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/description>/,
      /<description>([^<]+)<\/description>/,
    ]);
    const pubDate = block.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1] ?? null;
    const imageUrl =
      firstMatch(block, [
        /<media:content[^>]+url=["']([^"']+)["']/,
        /<media:thumbnail[^>]+url=["']([^"']+)["']/,
        /<enclosure[^>]+url=["']([^"']+)["'][^>]*type=["']image/,
        /<img[^>]+src=["']([^"']+)["']/,
      ]) || undefined;

    const title = cleanTitle(htmlToPlain(rawTitle));
    const desc = htmlToPlain(rawDesc);
    const url = link.trim().replace(/&amp;/gi, '&');

    if (title.length < 15 || !url.startsWith('http')) continue;
    if (/sponsored|advertisement|प्रायोजित/i.test(title)) continue;

    // When description is useless (URL-only or too short), fall back to title
    const usableDesc = isUselessDesc(desc) ? title : desc.slice(0, 2000);

    let publishedAt: string | null = null;
    if (pubDate) {
      const d = new Date(pubDate);
      publishedAt = isNaN(d.getTime()) ? null : d.toISOString();
    }

    items.push({
      url,
      title,
      description: usableDesc,
      source: resolveSource(block, feedHost),
      publishedAt,
      category,
      imageUrl: imageUrl?.startsWith('http') ? imageUrl : undefined,
    });
  }
  return items;
}
