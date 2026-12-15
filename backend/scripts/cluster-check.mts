/** Live check: fetch every feed, cluster headlines, print multi-publisher stories. */
import { parseItems, type RawArticle } from '../src/lib/rss.ts';
import { FEEDS, categoryFromUrl } from '../src/lib/sources.ts';
import { clusterTitles } from '../src/lib/cluster.ts';

const items: RawArticle[] = [];
await Promise.all(FEEDS.map(async (f) => {
  try {
    const r = await fetch(f.url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SamacharGramBot/2.0)' }, signal: AbortSignal.timeout(10000) });
    const got = parseItems(await r.text(), f.category === 'auto' ? 'auto' : f.category, f.url)
      .map((a) => ({ ...a, category: a.category === 'auto' ? (categoryFromUrl(a.url) ?? 'skip') : a.category }))
      .filter((a) => a.category !== 'skip' && (!a.publishedAt || Date.now() - Date.parse(a.publishedAt) < 36 * 3600e3));
    console.log(`${got.length}\t${f.url}`);
    items.push(...got);
  } catch (e) { console.log(`ERR\t${f.url}`); }
}));
const uniq = [...new Map(items.map((a) => [a.url, a])).values()];
const groups = clusterTitles(uniq.map((a) => a.title));
const multi = groups.filter((g) => new Set(g.map((i) => uniq[i].source)).size >= 2)
  .sort((a, b) => b.length - a.length);
console.log(`\nitems=${uniq.length} clusters=${groups.length} multiSource=${multi.length}`);
const bySrc: Record<string, number> = {}; uniq.forEach((a) => (bySrc[a.source] = (bySrc[a.source] ?? 0) + 1)); console.log(JSON.stringify(bySrc));
const byCat: Record<string, number> = {}; uniq.forEach((a) => (byCat[a.category] = (byCat[a.category] ?? 0) + 1)); console.log(JSON.stringify(byCat));
for (const g of multi.slice(0, 40)) {
  console.log(`\n== ${new Set(g.map((i) => uniq[i].source)).size} sources`);
  for (const i of g) console.log(`   [${uniq[i].source}|${uniq[i].category}] ${uniq[i].title}`);
}
console.log('TITLES_JSON ' + JSON.stringify(uniq.map((a) => [a.source, a.category, a.title])));
