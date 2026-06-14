import AsyncStorage from '@react-native-async-storage/async-storage';
import { NewsArticle } from '../types/news';

const CACHE_KEY_PREFIX = 'news_cache_v3_'; // bumped — forces fresh fetch after bug fix
const IMAGE_CACHE_KEY_PREFIX = 'og_image_v2_';
const CACHE_TTL = 30 * 60 * 1000; // 30 min
const IMAGE_CACHE_TTL = 12 * 60 * 60 * 1000; // 12 hours

// ---------- RSS parser (regex-based, works for all RSS 2.0) ----------

interface RawItem {
  title: string;
  link: string;
  description: string;
  pubDate: string;
  source: string;
  mediaImage?: string;
}

function extractTag(xml: string, tag: string): string {
  // Handles both plain text and CDATA sections
  const re = new RegExp(
    `<${tag}(?:[^>]*)>(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([\\s\\S]*?))</${tag}>`,
    'i'
  );
  const m = xml.match(re);
  if (!m) return '';
  return (m[1] ?? m[2] ?? '').trim();
}

function extractAttr(xml: string, tag: string, attr: string): string {
  const re = new RegExp(`<${tag}[^>]+${attr}=["']([^"']+)["']`, 'i');
  const m = xml.match(re);
  return m ? m[1] : '';
}

// Decode HTML entities then strip all HTML tags → plain readable text
function htmlToPlainText(raw: string): string {
  return raw
    // 1. Decode common named entities
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&apos;/gi, "'")
    // 2. Decode numeric entities  &#160;  &#8217; etc.
    .replace(/&#(\d+);/gi, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    // 3. Now strip actual HTML tags
    .replace(/<[^>]+>/g, ' ')
    // 4. Collapse whitespace
    .replace(/\s+/g, ' ')
    .trim();
}

// Strip " - Source Name" suffix that Google News appends to titles
function cleanTitle(title: string): string {
  // Matches " - Jagran", " - NDTV", " - Times of India" etc at end of string
  return title.replace(/\s*[-–—]\s*[^-–—]{2,40}$/, '').trim();
}

function extractImageFromHtml(html: string): string | undefined {
  // Try <img src=...>
  const m =
    html.match(/<img[^>]+src=["']([^"']+)["']/i) ??
    html.match(/src=["']([^"']+)["'][^>]+class=["'][^"']*img[^"']*["']/i);
  if (m) return m[1];
  return undefined;
}

function parseRSSItems(xml: string): RawItem[] {
  const items: RawItem[] = [];
  const itemRe = /<item[^>]*>([\s\S]*?)<\/item>/gi;
  let m: RegExpExecArray | null;

  while ((m = itemRe.exec(xml)) !== null) {
    const raw = m[1];

    // Extract <link> (text node after the tag, NOT in CDATA)
    const linkMatch = raw.match(/<link>([^<]+)<\/link>/i);
    const link = linkMatch ? linkMatch[1].trim() : extractTag(raw, 'guid');

    // media:content or media:thumbnail for image
    const mediaImage =
      extractAttr(raw, 'media:content', 'url') ||
      extractAttr(raw, 'media:thumbnail', 'url') ||
      extractAttr(raw, 'enclosure', 'url') ||
      undefined;

    const desc = extractTag(raw, 'description');
    const rssImage = mediaImage || extractImageFromHtml(desc);

    // source name
    const sourceTagContent = extractTag(raw, 'source');
    const sourceAttrUrl = extractAttr(raw, 'source', 'url');

    const rawTitle = htmlToPlainText(extractTag(raw, 'title'));
    items.push({
      title: cleanTitle(rawTitle),
      link,
      description: htmlToPlainText(desc), // decoded + stripped here
      pubDate: extractTag(raw, 'pubDate'),
      source: sourceTagContent || 'Google News',
      mediaImage: rssImage,
    });
  }

  return items;
}

// ---------- Relative time in Hindi ----------

export function timeAgoHindi(dateStr: string): string {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return 'अभी';
  if (diff < 3600) return `${Math.floor(diff / 60)} मिनट पहले`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} घंटे पहले`;
  return `${Math.floor(diff / 86400)} दिन पहले`;
}

// ---------- og:image fetcher ----------

export async function fetchOgImage(articleUrl: string): Promise<string | undefined> {
  if (!articleUrl) return undefined;

  const cacheKey = IMAGE_CACHE_KEY_PREFIX + articleUrl.slice(0, 200);
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const { url, ts } = JSON.parse(cached);
      if (Date.now() - ts < IMAGE_CACHE_TTL) return url ?? undefined;
    }
  } catch {}

  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(articleUrl, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 14) SamacharNow/1.0',
        Accept: 'text/html',
      },
      redirect: 'follow',
    });
    clearTimeout(tid);

    if (!res.ok) return undefined;
    // Only read first 8KB to find og:image quickly
    const reader = res.body?.getReader();
    let html = '';
    if (reader) {
      let done = false;
      while (!done && html.length < 8192) {
        const { value, done: d } = await reader.read();
        if (d) { done = true; break; }
        html += new TextDecoder().decode(value);
      }
      reader.cancel().catch(() => {});
    }

    const ogMatch =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ??
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ??
      html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);

    const url = ogMatch ? ogMatch[1] : null;
    await AsyncStorage.setItem(cacheKey, JSON.stringify({ url, ts: Date.now() }));
    return url ?? undefined;
  } catch {
    return undefined;
  }
}

// ---------- Main fetch function ----------

export async function fetchGoogleNews(
  categoryId: string,
  rssUrl: string
): Promise<NewsArticle[]> {
  const cacheKey = CACHE_KEY_PREFIX + categoryId;

  // Return cached data if fresh
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const { data, ts } = JSON.parse(cached) as { data: NewsArticle[]; ts: number };
      if (Date.now() - ts < CACHE_TTL) return data;
    }
  } catch {}

  // Fetch RSS
  const res = await fetch(rssUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 14) SamacharNow/1.0',
      Accept: 'application/rss+xml, text/xml, */*',
    },
  });

  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();

  const rawItems = parseRSSItems(xml).slice(0, 25);

  const articles: NewsArticle[] = rawItems.map((item, idx) => ({
    id: `${categoryId}-${idx}-${item.link.slice(-30)}`,
    title: item.title,
    titleHindi: item.title, // will be updated by Gemini
    summaryHindi: '', // will be updated by Gemini
    description: item.description, // already clean from htmlToPlainText() in parser
    url: item.link,
    imageUrl: item.mediaImage,
    source: item.source,
    category: categoryId,
    publishedAt: item.pubDate,
    isBookmarked: false,
    summaryLoading: true,
  }));

  try {
    await AsyncStorage.setItem(cacheKey, JSON.stringify({ data: articles, ts: Date.now() }));
  } catch {}

  return articles;
}
