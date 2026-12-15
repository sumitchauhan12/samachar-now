/** Probe candidate RSS feeds: item count, newest item age, and whether article text extracts. */
import { parseItems } from '../src/lib/rss.ts';
import { extractFromHtml } from '../src/lib/extract.ts';

const UA = 'Mozilla/5.0 (compatible; SamacharGramBot/2.0; +https://sumitchauhan12.github.io/samachar-now/)';
const urls = process.argv.slice(2).length ? process.argv.slice(2) : (await import('fs')).readFileSync('scripts/candidates.txt','utf8').split('\n').map(s=>s.trim()).filter(s=>s&&!s.startsWith('#'));

async function get(u: string) {
  const r = await fetch(u, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(10000) });
  return { status: r.status, text: r.ok ? await r.text() : '' };
}

for (const u of urls) {
  try {
    const f = await get(u);
    const items = parseItems(f.text, 'x', u);
    const newest = items.map(i => i.publishedAt).filter(Boolean).sort().pop();
    const ageH = newest ? ((Date.now() - Date.parse(newest!)) / 3600e3).toFixed(1) : '?';
    const last24 = items.filter(i => i.publishedAt && Date.now() - Date.parse(i.publishedAt) < 24*3600e3).length;
    let bodies: number[] = [];
    for (const it of items.slice(0, 3)) {
      try { const p = await get(it.url); bodies.push(p.text ? extractFromHtml(p.text).body.length : -p.status); } catch { bodies.push(-1); }
    }
    const rawDate=(f.text.match(/<(pubDate|dc:date|updated|published)>([^<]+)</)||[])[2]??'-';
    const paths=[...new Set(items.slice(0,40).map(i=>{try{return new URL(i.url).pathname.split('/')[1]}catch{return ''}}))].slice(0,12).join(',');
    console.log(`${f.status}\traw=${rawDate}\tpaths=${paths}\t${f.status}\titems=${items.length}\t24h=${last24}\tnewest=${ageH}h\tbody=${bodies.join(',')}\tsrc=${items[0]?.source ?? ''}\t${u}`);
  } catch (e) { console.log(`ERR\t${String(e).slice(0,60)}\t${u}`); }
}
