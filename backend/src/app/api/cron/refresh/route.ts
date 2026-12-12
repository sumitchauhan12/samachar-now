import { NextRequest, NextResponse } from 'next/server';
import { getDb, initSchema } from '@/lib/db';
import { parseItems, type RawArticle } from '@/lib/rss';
import { FEEDS, PER_CATEGORY_PER_RUN } from '@/lib/sources';
import { fetchArticle } from '@/lib/extract';
import { summarize, GROQ_DELAY_MS } from '@/lib/groq';
import {
  preFilter, detectSensitivity, validateSummary,
  MIN_SOURCE_CHARS, SUICIDE_HELPLINE_LINE,
} from '@/lib/guardrails';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const TIME_BUDGET_MS = 240_000;
const MAX_AGE_MS = 36 * 3600_000; // ignore items older than 36h

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchFeed(category: string, url: string): Promise<{ items: RawArticle[]; status: string }> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SamacharGramBot/2.0)' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { items: [], status: `http ${res.status}` };
    const items = parseItems(await res.text(), category, url);
    return { items, status: `ok ${items.length}` };
  } catch (e) {
    return { items: [], status: `error ${String(e).slice(0, 60)}` };
  }
}

export async function POST(req: NextRequest) {
  const started = Date.now();
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await initSchema();
    const db = getDb();

    // 1. Pull every feed in parallel
    const feedStatus: Record<string, string> = {};
    const perCategory: Record<string, RawArticle[]> = {};
    await Promise.all(
      Object.entries(FEEDS).flatMap(([category, urls]) =>
        urls.map(async (url) => {
          const { items, status } = await fetchFeed(category, url);
          feedStatus[url] = status;
          (perCategory[category] ??= []).push(...items);
        })
      )
    );

    // 2. Choose fresh, unseen, non-junk candidates per category
    const allUrls = Object.values(perCategory).flat().map((a) => a.url);
    const known = allUrls.length
      ? ((await db`SELECT url FROM articles WHERE url = ANY(${allUrls})`) as { url: string }[])
      : [];
    const seen = new Set(known.map((r) => r.url));
    const prefiltered: Record<string, number> = {};
    const candidates: RawArticle[] = [];

    for (const [category, items] of Object.entries(perCategory)) {
      const titleKeys = new Set<string>();
      const fresh = items
        .filter((a) => !a.publishedAt || Date.now() - Date.parse(a.publishedAt) < MAX_AGE_MS)
        .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
      let picked = 0;
      for (const a of fresh) {
        if (picked >= PER_CATEGORY_PER_RUN) break;
        if (seen.has(a.url)) continue;
        const key = a.title.split(/\s+/).slice(0, 6).join(' ');
        if (titleKeys.has(key)) continue;
        titleKeys.add(key);
        seen.add(a.url);
        const why = preFilter(a.title);
        if (why) {
          prefiltered[why] = (prefiltered[why] ?? 0) + 1;
          await db`
            INSERT INTO articles (url, category, title, source, published_at, status, reject_reason)
            VALUES (${a.url}, ${a.category}, ${a.title}, ${a.source}, ${a.publishedAt}, 'rejected', ${'prefilter: ' + why})
            ON CONFLICT (url) DO NOTHING`;
          continue;
        }
        candidates.push(a);
        picked++;
      }
    }

    // 3. Read the real article pages (parallel, bounded by per-fetch timeout)
    const pages = await Promise.all(candidates.map((a) => fetchArticle(a.url)));

    // 4. Summarise sequentially (Groq rate limit) with guardrails
    let published = 0;
    const rejected: Record<string, number> = {};
    let processed = 0;
    let rateLimitedStop = false;

    for (let i = 0; i < candidates.length; i++) {
      if (Date.now() - started > TIME_BUDGET_MS) break;
      processed++;
      const a = candidates[i];
      const page = pages[i];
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
        if (i < candidates.length - 1) await sleep(GROQ_DELAY_MS);
      }

      // Transient Groq failures are not recorded, so the item is retried next run.
      if (reason && /^groq|GROQ_API_KEY/.test(reason)) {
        rejected[reason] = (rejected[reason] ?? 0) + 1;
        continue;
      }

      await db`
        INSERT INTO articles (url, category, title, title_hindi, summary_hindi, source,
                              published_at, image_url, status, reject_reason)
        VALUES (${a.url}, ${a.category}, ${a.title}, ${titleHindi}, ${summaryHindi}, ${a.source},
                ${a.publishedAt}, ${imageUrl}, ${reason ? 'rejected' : 'published'}, ${reason})
        ON CONFLICT (url) DO NOTHING`;
      if (reason) {
        const k = reason.split(':')[0];
        rejected[k] = (rejected[k] ?? 0) + 1;
      } else {
        published++;
      }
    }

    // 5. Keep the table small: newest 100 published + 300 rejected per category
    await db`
      DELETE FROM articles WHERE id IN (
        SELECT id FROM (
          SELECT id, ROW_NUMBER() OVER (
            PARTITION BY category, COALESCE(status, 'legacy') ORDER BY created_at DESC) AS rn,
            status
          FROM articles
        ) r
        WHERE (r.status = 'published' AND rn > 100) OR (r.status IS DISTINCT FROM 'published' AND rn > 300)
      )`;

    return NextResponse.json({
      message: 'Refresh complete',
      tookMs: Date.now() - started,
      candidates: candidates.length,
      processed,
      published,
      rateLimitedStop,
      rejected,
      prefiltered,
      feedStatus,
    });
  } catch (err) {
    console.error('Refresh error:', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
