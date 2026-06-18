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

function extractSource(xml: string, fallback: string): string {
  const m = xml.match(/<managingEditor>[^<]*<\/managingEditor>|<title>([^<]+)<\/title>/);
  return m?.[1]?.trim() || fallback;
}

function parseItems(xml: string, category: string, feedUrl: string): RawArticle[] {
  const items: RawArticle[] = [];
  const feedHost = new URL(feedUrl).hostname.replace(/^www\./, '');
  const blocks = xml.match(/<item>([\s\S]*?)<\/item>/g) ?? [];

  for (const block of blocks) {
    const title = block.match(/<title><!\[CDATA\[([^\]]+)\]\]><\/title>|<title>([^<]+)<\/title>/)?.[1]
      ?? block.match(/<title>([^<]+)<\/title>/)?.[1]
      ?? '';
    const link  = block.match(/<link>([^<]+)<\/link>|<guid[^>]*>([^<]+)<\/guid>/)?.[1]
      ?? block.match(/<guid[^>]*>([^<]+)<\/guid>/)?.[1]
      ?? '';
    const desc  = block.match(/<description><!\[CDATA\[([^\]]+)\]\]><\/description>|<description>([^<]+)<\/description>/)?.[1]
      ?? block.match(/<description>([^<]+)<\/description>/)?.[1]
      ?? '';
    const pubDate = block.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1] ?? null;
    const source = block.match(/<source[^>]*>([^<]+)<\/source>/)?.[1]?.trim() || feedHost;

    const cleanTitle = title.replace(/<[^>]+>/g, '').trim();
    const cleanDesc  = desc.replace(/<[^>]+>/g, '').trim();
    const cleanLink  = link.trim();

    if (cleanTitle.length < 15 || cleanDesc.length < 60 || !cleanLink.startsWith('http')) continue;
    if (/sponsored|advertisement|प्रायोजित/i.test(cleanTitle)) continue;

    items.push({
      url: cleanLink,
      title: cleanTitle,
      description: cleanDesc.slice(0, 2000),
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

    // Deduplicate by title prefix within category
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
