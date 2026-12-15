/**
 * Same-story detection across publishers, from headlines only (pure, testable).
 *
 * Hindi outlets word the same story differently, so we compare "content tokens":
 * stopwords removed, nukta/chandrabindu normalised, words cut to a 4-letter stem.
 *
 * Tokens are weighted by rarity across the current batch of headlines (IDF), so
 * a topic word that is in 50 headlines today ("ट्रेड डील") counts for little and
 * the specifics ("राहुल", "5 सवाल") decide. Clustering is leader-based: an item
 * joins a cluster only if it matches that cluster's first item, so one big topic
 * cannot chain unrelated stories together.
 *
 * Conservative on purpose: a missed match only costs a duplicate card; a false
 * match would wrongly mark an unrelated story as "verified".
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

export type Idf = (token: string) => number;

/** Rarity weights for a batch of token sets. Unknown tokens get the max weight. */
export function buildIdf(sets: Set<string>[]): Idf {
  const df = new Map<string, number>();
  for (const s of sets) for (const t of s) df.set(t, (df.get(t) ?? 0) + 1);
  const n = Math.max(sets.length, 1);
  return (t) => Math.log((n + 1) / ((df.get(t) ?? 0) + 1)) + 0.1;
}

const flatIdf: Idf = () => 1;

export function sameStory(a: Set<string>, b: Set<string>, idf: Idf = flatIdf, threshold = 0.4): boolean {
  let shared = 0;
  let sharedW = 0;
  for (const t of a) if (b.has(t)) { shared++; sharedW += idf(t); }
  if (shared < 3) return false;
  const w = (s: Set<string>) => { let x = 0; for (const t of s) x += idf(t); return x; };
  const minW = Math.min(w(a), w(b));
  return minW > 0 && sharedW / minW >= threshold;
}

/**
 * Leader clustering. Items are taken in the given order (put preferred/newest
 * first); each joins the first cluster whose leader it matches, else starts one.
 */
export function clusterTitles(titles: string[], idf?: Idf): number[][] {
  const toks = titles.map(storyTokens);
  const weights = idf ?? buildIdf(toks);
  const clusters: { leader: number; members: number[] }[] = [];
  toks.forEach((t, i) => {
    const hit = clusters.find((c) => sameStory(toks[c.leader], t, weights));
    if (hit) hit.members.push(i);
    else clusters.push({ leader: i, members: [i] });
  });
  return clusters.map((c) => c.members);
}
