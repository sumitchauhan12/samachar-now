import AsyncStorage from '@react-native-async-storage/async-storage';
import { NewsArticle } from '../types/news';

const CACHE_KEY_PREFIX = 'news_cache_v4_'; // bumped — quality filtering applied
const IMAGE_CACHE_KEY_PREFIX = 'og_image_v3_';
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

// ---------- Article content + og:image fetcher ----------

export interface ArticleContent {
  bodyText: string;   // first ~2500 chars of article body
}

const ARTICLE_CACHE_TTL = 6 * 60 * 60 * 1000; // 6 hours

export async function fetchArticleContent(articleUrl: string): Promise<ArticleContent | null> {
  if (!articleUrl) return null;

  const cacheKey = IMAGE_CACHE_KEY_PREFIX + 'body_' + articleUrl.slice(0, 180);
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const { data, ts } = JSON.parse(cached);
      if (Date.now() - ts < ARTICLE_CACHE_TTL) return data ?? null;
    }
  } catch {}

  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 7000);
    const res = await fetch(articleUrl, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 14; Mobile) SamacharNow/1.0',
        Accept: 'text/html',
      },
      redirect: 'follow',
    });
    clearTimeout(tid);
    if (!res.ok) return null;

    // Read up to 50KB — enough for article body
    const reader = res.body?.getReader();
    let html = '';
    if (reader) {
      let done = false;
      while (!done && html.length < 51200) {
        const { value, done: d } = await reader.read();
        if (d) { done = true; break; }
        html += new TextDecoder().decode(value);
      }
      reader.cancel().catch(() => {});
    }

    // Extract article body text from <article>, <main>, or <p> tags
    const bodyText = extractArticleBody(html);

    // Reject cookie/consent walls — they produce useless summaries
    if (!bodyText || isCookieWall(bodyText)) {
      await AsyncStorage.setItem(cacheKey, JSON.stringify({ data: null, ts: Date.now() }));
      return null;
    }

    const data: ArticleContent = { bodyText };
    await AsyncStorage.setItem(cacheKey, JSON.stringify({ data, ts: Date.now() }));
    return data;
  } catch {
    return null;
  }
}

function extractArticleBody(html: string): string {
  // Remove script/style/nav/header/footer/aside noise
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<header[\s\S]*?<\/header>/gi, '')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '')
    .replace(/<aside[\s\S]*?<\/aside>/gi, '');

  // Try <article> first, then <main>, then all <p> tags
  const articleMatch = cleaned.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch    = cleaned.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const source = articleMatch?.[1] ?? mainMatch?.[1] ?? cleaned;

  // Extract all <p> text
  const paragraphs: string[] = [];
  const pRe = /<p[^>]*>([\s\S]*?)<\/p>/gi;
  let m: RegExpExecArray | null;
  while ((m = pRe.exec(source)) !== null) {
    const text = htmlToPlainText(m[1]).trim();
    if (text.length > 40) paragraphs.push(text); // skip tiny captions
  }

  const body = paragraphs.join(' ').slice(0, 2500);
  return body;
}

// Detect cookie consent / paywall pages so we fall back to RSS description
function isCookieWall(text: string): boolean {
  const lower = text.toLowerCase();
  const cookieHits = [
    'accept all', 'reject all', 'cookie', 'cookies', 'consent',
    'gdpr', 'privacy policy', 'we use cookies', 'non-personalized',
    'personalized content', 'accept and continue', 'manage preferences',
  ];
  let hits = 0;
  for (const kw of cookieHits) {
    if (lower.includes(kw)) hits++;
  }
  // If 3+ cookie-related phrases, treat as consent wall
  return hits >= 3;
}

// ---------- Quality filters ----------

// Reject articles that are too thin, promotional, or clearly clickbait
function isQualityArticle(item: RawItem): boolean {
  const title = item.title.trim();
  const desc  = item.description.trim();

  if (title.length < 15) return false;   // headline too short to be real news
  if (desc.length  < 60) return false;   // no real content beyond headline
  if (!item.link.startsWith('http')) return false;

  // Promotional / sponsored content
  const lower = title.toLowerCase();
  const promoTerms = [
    'प्रायोजित', 'विज्ञापन', 'sponsored', 'advertisement',
    'buy now', 'discount', 'sale', 'coupon', 'promo', 'offer of the',
  ];
  if (promoTerms.some(t => lower.includes(t))) return false;

  // Excessive exclamation = clickbait
  if ((title.match(/!/g) ?? []).length > 2) return false;

  return true;
}

// Remove near-duplicate stories — Google News often returns the same event
// from 5 different outlets. Key = first 4 words of the title (lang-agnostic).
function deduplicateByTitle(items: RawItem[]): RawItem[] {
  const seen = new Set<string>();
  return items.filter(item => {
    // Keep Devanagari (ऀ-ॿ), Latin word chars, and spaces; strip punctuation
    const key = item.title
      .replace(/[^\wऀ-ॿ\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .slice(0, 4)
      .join(' ')
      .toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Cap articles per source domain — prevents one outlet flooding the feed
function limitPerSource(items: RawItem[], max: number): RawItem[] {
  const counts: Record<string, number> = {};
  return items.filter(item => {
    let domain = item.link;
    try { domain = new URL(item.link).hostname; } catch {}
    counts[domain] = (counts[domain] ?? 0) + 1;
    return counts[domain] <= max;
  });
}

// ---------- Backend API fetch ----------

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL ?? '';

interface BackendRow {
  id: string;
  url: string;
  category: string;
  title: string;
  title_hindi: string | null;
  summary_hindi: string | null;
  source: string;
  published_at: string | null;
  created_at: string | null;
}

export async function fetchFromBackend(categoryId: string, limit = 50): Promise<NewsArticle[]> {
  if (!BACKEND_URL) throw new Error('No BACKEND_URL');

  const res = await fetch(`${BACKEND_URL}/api/news?category=${categoryId}&limit=${limit}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Backend HTTP ${res.status}`);

  const { articles } = (await res.json()) as { articles: BackendRow[] };

  return articles.map((row): NewsArticle => ({
    id: row.id,
    title: row.title,
    titleHindi: row.title_hindi ?? row.title,
    summaryHindi: row.summary_hindi ?? '',
    description: row.summary_hindi ?? '',
    url: row.url,
    source: row.source,
    category: row.category,
    publishedAt: row.published_at ?? '',
    createdAt: row.created_at ?? undefined,
    isBookmarked: false,
    summaryLoading: false,
    isNew: false, // store sets this after comparing with lastVisitAt
  }));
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

  // Parse all items, then apply quality pipeline before capping at 25.
  // Fetching more and filtering ensures we still get a full feed after removals.
  const rawItems = limitPerSource(
    deduplicateByTitle(
      parseRSSItems(xml).filter(isQualityArticle)
    ),
    3   // max 3 articles from any single outlet
  ).slice(0, 25);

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
