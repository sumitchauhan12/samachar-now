import { getDb, initSchema } from './db';
import { parseItems, type RawArticle } from './rss';
import { FEEDS, PER_CATEGORY_PER_RUN, SOURCE_PRIORITY, categoryFromUrl, type Feed } from './sources';
import { fetchArticle, type Extracted } from './extract';
import { summarize, GROQ_DELAY_MS } from './groq';
import { storyTokens, buildIdf, sameStory, clusterTitles } from './cluster';
import { maybeWriteDeepRead } from './deep';
import { ensureHistoryDay, istDayKey } from './history';
import {
  preFilter, detectSensitivity, validateSummary,
  MIN_SOURCE_CHARS, SUICIDE_HELPLINE_LINE,
} from './guardrails';

const TIME_BUDGET_MS = 240_000;
const MAX_AGE_MS = 36 * 3600_000; // ignore items older than 36h
/** Hard cap per run across all categories, so one run fits Groq's per-minute token limit. */
const MAX_SUMMARIES_PER_RUN = 18;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface SourceRef { source: string; url: string; title?: string }

async function fetchFeed(feed: Feed): Promise<{ items: RawArticle[]; status: string }> {
  try {
    const res = await fetch(feed.url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SamacharGramBot/2.0)' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { items: [], status: `http ${res.status}` };
    let items = parseItems(await res.text(), feed.category, feed.url);
    if (feed.category === 'auto') {
      items = items
        .map((a) => ({ ...a, category: categoryFromUrl(a.url) ?? '' }))
        .filter((a) => a.category);
    }
    return { items, status: `ok ${items.length}` };
  } catch (e) {
    return { items: [], status: `error ${String(e).slice(0, 60)}` };
  }
}

const priority = (a: RawArticle) => SOURCE_PRIORITY[a.source] ?? 9;

/** One entry per publisher, preferred publishers first. */
export function distinctSources(items: RawArticle[]): SourceRef[] {
  const seen = new Map<string, SourceRef>();
  for (const a of [...items].sort((x, y) => priority(x) - priority(y))) {
    if (!seen.has(a.source)) seen.set(a.source, { source: a.source, url: a.url, title: a.title });
  }
  return [...seen.values()];
}

export type RefreshResult = Record<string, unknown> & { published: number };

interface Candidate {
  members: RawArticle[];   // unseen copies of the story, preferred first
  sources: SourceRef[];    // every publisher carrying it (incl. already-seen copies)
  category: string;
}

/** Pull feeds, group same-story copies, summarise with guardrails, store. */
export async function runRefresh(): Promise<RefreshResult> {
  const started = Date.now();
  await initSchema();
  const db = getDb();

  // 0. Daily extras first, so they never lose the Groq budget to briefs
  const extras: Record<string, unknown> = {};
  try { extras.history = await ensureHistoryDay(istDayKey()); } catch (e) { extras.history = `error ${String(e).slice(0, 80)}`; }
  // In-depth explainer for the most widely reported story of the last runs (a few per day)
  try { extras.deep = await maybeWriteDeepRead(); } catch (e) { extras.deep = `error ${String(e).slice(0, 80)}`; }

  // 1. Pull every feed in parallel
  const feedStatus: Record<string, string> = {};
  const fetched: RawArticle[] = [];
  await Promise.all(FEEDS.map(async (f) => {
    const { items, status } = await fetchFeed(f);
    feedStatus[f.url] = status;
    fetched.push(...items);
  }));

  // 2. Fresh, unique items, preferred publishers and newest first (cluster leaders)
  const byUrl = new Map<string, RawArticle>();
  for (const a of fetched) {
    if (a.publishedAt && Date.now() - Date.parse(a.publishedAt) > MAX_AGE_MS) continue;
    if (!byUrl.has(a.url)) byUrl.set(a.url, a);
  }
  const items = [...byUrl.values()].sort((a, b) =>
    (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '') || priority(a) - priority(b));

  const urls = items.map((a) => a.url);
  const known = urls.length
    ? ((await db`SELECT url FROM articles WHERE url = ANY(${urls})`) as { url: string }[])
    : [];
  const seen = new Set(known.map((r) => r.url));

  // 3. Group same-story copies across publishers
  const idf = buildIdf(items.map((a) => storyTokens(a.title)));
  const groups = clusterTitles(items.map((a) => a.title), idf).map((g) => g.map((i) => items[i]));

  // Stories we already published in the last 48h, to merge new publishers into them
  const recent = (await db`
    SELECT id, title, sources FROM articles
    WHERE status = 'published' AND kind = 'brief' AND created_at > NOW() - INTERVAL '48 hours'`) as
    { id: string; title: string; sources: SourceRef[] | null }[];
  for (const r of recent) if (typeof r.sources === 'string') r.sources = JSON.parse(r.sources);
  const recentToks = recent.map((r) => storyTokens(r.title));

  let mergedInto = 0;
  const candidates: Candidate[] = [];
  const prefiltered: Record<string, number> = {};

  for (const g of groups) {
    const sources = distinctSources(g);
    const hit = recent.findIndex((_, i) => g.some((a) => sameStory(storyTokens(a.title), recentToks[i], idf)));
    if (hit >= 0) {
      const r = recent[hit];
      const have = new Set((r.sources ?? []).map((s) => s.source));
      const add = sources.filter((s) => !have.has(s.source));
      if (add.length) {
        const merged = [...(r.sources ?? []), ...add];
        await db`UPDATE articles SET sources = ${JSON.stringify(merged)}::text::jsonb, source_count = ${merged.length}
                 WHERE id = ${r.id}`;
        r.sources = merged;
        mergedInto++;
      }
      continue;
    }
    const unseen = g.filter((a) => !seen.has(a.url)).sort((x, y) => priority(x) - priority(y));
    if (!unseen.length) continue;
    const why = preFilter(unseen[0].title);
    if (why) {
      prefiltered[why] = (prefiltered[why] ?? 0) + 1;
      for (const a of unseen) {
        await db`
          INSERT INTO articles (url, category, title, source, published_at, status, reject_reason)
          VALUES (${a.url}, ${a.category}, ${a.title}, ${a.source}, ${a.publishedAt}, 'rejected', ${'prefilter: ' + why})
          ON CONFLICT (url) DO NOTHING`;
      }
      continue;
    }
    candidates.push({ members: unseen, sources, category: unseen[0].category });
  }

  // 4. Most-confirmed stories first, then newest; cap per category and per run
  candidates.sort((a, b) =>
    b.sources.length - a.sources.length ||
    (b.members[0].publishedAt ?? '').localeCompare(a.members[0].publishedAt ?? ''));
  const perCat: Record<string, number> = {};
  const chosen = candidates.filter((c) => {
    const n = perCat[c.category] ?? 0;
    if (n >= PER_CATEGORY_PER_RUN) return false;
    perCat[c.category] = n + 1;
    return true;
  }).slice(0, MAX_SUMMARIES_PER_RUN);

  // 5. Read real article pages: preferred copy, falling back to the next publisher
  const pages: Array<{ article: RawArticle; page: Extracted | null }> = await Promise.all(
    chosen.map(async (c) => {
      for (const a of c.members.slice(0, 3)) {
        const page = await fetchArticle(a.url);
        if (page && page.body.length >= MIN_SOURCE_CHARS) return { article: a, page };
      }
      return { article: c.members[0], page: null };
    })
  );

  // 6. Summarise sequentially (Groq rate limit) with guardrails
  let published = 0;
  const rejected: Record<string, number> = {};
  let processed = 0;
  let rateLimitedStop = false;

  for (let i = 0; i < chosen.length; i++) {
    if (Date.now() - started > TIME_BUDGET_MS) break;
    processed++;
    const c = chosen[i];
    const { article: a, page } = pages[i];
    const sourceText = [a.description !== a.title ? a.description : '', page?.body ?? '']
      .sort((x, y) => y.length - x.length)[0];
    const imageUrl = page?.imageUrl ?? a.imageUrl ?? null;

    let reason: string | null = null;
    let titleHindi: string | null = null;
    let summaryHindi: string | null = null;

    if (sourceText.length < MIN_SOURCE_CHARS) {
      reason = 'thin source';
    } else {
      const sensitivity = detectSensitivity(`${a.title} ${sourceText}`);
      let out = await summarize(a.title, sourceText, sensitivity);
      // Rate limited: wait what Groq asks (max 20s) and retry once; if still
      // limited, stop this run — unprocessed items are picked up next run.
      if (!out.ok && out.retryAfterMs !== undefined) {
        const wait = Math.min(out.retryAfterMs + 500, 20_000);
        if (Date.now() - started + wait > TIME_BUDGET_MS) { rateLimitedStop = true; break; }
        await sleep(wait);
        out = await summarize(a.title, sourceText, sensitivity);
        if (!out.ok && out.retryAfterMs !== undefined) { rateLimitedStop = true; break; }
      }
      if (!out.ok) {
        reason = out.reason;
      } else {
        reason = validateSummary(out, `${a.title} ${sourceText}`);
        if (!reason) {
          titleHindi = out.titleHindi;
          summaryHindi = sensitivity.suicide
            ? `${out.summaryHindi} ${SUICIDE_HELPLINE_LINE}`
            : out.summaryHindi;
        }
      }
      if (i < chosen.length - 1) await sleep(GROQ_DELAY_MS);
    }

    // Transient Groq failures are not recorded, so the item is retried next run.
    if (reason && /^groq|GROQ_API_KEY/.test(reason)) {
      rejected[reason] = (rejected[reason] ?? 0) + 1;
      continue;
    }

    await db`
      INSERT INTO articles (url, category, title, title_hindi, summary_hindi, source,
                            published_at, image_url, status, reject_reason, sources, source_count)
      VALUES (${a.url}, ${c.category}, ${a.title}, ${titleHindi}, ${summaryHindi}, ${a.source},
              ${a.publishedAt}, ${imageUrl}, ${reason ? 'rejected' : 'published'}, ${reason},
              ${JSON.stringify(c.sources)}::text::jsonb, ${c.sources.length})
      ON CONFLICT (url) DO NOTHING`;
    if (reason) {
      const k = reason.split(':')[0];
      rejected[k] = (rejected[k] ?? 0) + 1;
    } else {
      published++;
    }
  }

  // 7. Keep the table small: newest 100 published + 300 rejected per category
  await db`
    DELETE FROM articles WHERE id IN (
      SELECT id FROM (
        SELECT id, ROW_NUMBER() OVER (
          PARTITION BY category, kind, COALESCE(status, 'legacy') ORDER BY created_at DESC) AS rn,
          status
        FROM articles
      ) r
      WHERE (r.status = 'published' AND rn > 100) OR (r.status IS DISTINCT FROM 'published' AND rn > 300)
    )`;

  return {
    message: 'Refresh complete',
    tookMs: Date.now() - started,
    items: items.length,
    stories: groups.length,
    multiSource: groups.filter((g) => distinctSources(g).length > 1).length,
    mergedInto,
    candidates: candidates.length,
    processed,
    published,
    rateLimitedStop,
    rejected,
    prefiltered,
    extras,
    feedStatus,
  };
}
