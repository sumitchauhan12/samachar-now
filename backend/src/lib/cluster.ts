/**
 * Same-story detection across publishers, from headlines only (pure, testable).
 *
 * Hindi outlets word the same story differently, so we compare "content tokens":
 * stopwords removed, nukta/chandrabindu normalised, words cut to a 4-letter stem.
 * Two headlines are the same story when they share ≥3 tokens covering ≥45% of
 * the shorter one. Conservative on purpose: a missed match only costs a duplicate
 * card; a false match would wrongly mark an unrelated story as "verified".
 */

const STOPWORDS = new Set((
  'का की के को में से ने पर और है हैं था थी थे हो होगा होगी होंगे एक यह वह ये वे इस उस इन उन ' +
  'लिए बाद तक भी नहीं ही कर करें करेंगे किया किए की गया गई गए हुआ हुई हुए दिया दी दिए साथ बीच अब ' +
  'जब तब कि जो तो या फिर पहले बार नया नई नए बड़ा बड़ी बड़े जानें जानिए क्या क्यों कैसे कौन कहां ' +
  'कहा बोले बताया अपने अपनी अपना सबसे लेकर रहा रही रहे वाले वाली दो ' +
  'the a an of to in on for and is are was with by at from as'
).split(/\s+/));

function normalise(s: string): string {
  return s
    .normalize('NFC')
    .replace(/़/g, '')        // nukta: ज़ → ज
    .replace(/ँ/g, 'ं')  // chandrabindu → anusvara
    .toLowerCase();
}

export function storyTokens(title: string): Set<string> {
  const out = new Set<string>();
  for (const raw of normalise(title).split(/[^\p{L}\p{M}\p{N}]+/u)) {
    if (!raw || STOPWORDS.has(raw)) continue;
    if (/^\d+$/.test(raw)) { if (raw.length >= 2) out.add(raw); continue; }
    const chars = [...raw];
    if (chars.length < 2) continue;
    out.add(chars.slice(0, 4).join(''));
  }
  return out;
}

export function sameStory(a: Set<string>, b: Set<string>): boolean {
  let shared = 0;
  for (const t of a) if (b.has(t)) shared++;
  const smaller = Math.min(a.size, b.size);
  return smaller > 0 && shared >= 3 && shared / smaller >= 0.45;
}

/** Union-find clustering. Returns groups of indexes into `titles`. */
export function clusterTitles(titles: string[]): number[][] {
  const toks = titles.map(storyTokens);
  const parent = titles.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < toks.length; i++) {
    for (let j = i + 1; j < toks.length; j++) {
      if (sameStory(toks[i], toks[j])) parent[find(i)] = find(j);
    }
  }
  const groups = new Map<number, number[]>();
  titles.forEach((_, i) => {
    const r = find(i);
    (groups.get(r) ?? groups.set(r, []).get(r)!).push(i);
  });
  return [...groups.values()];
}
