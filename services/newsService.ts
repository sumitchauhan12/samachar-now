import AsyncStorage from '@react-native-async-storage/async-storage';
import { NewsArticle, ReportReason, SourceRef, HistoryItem } from '../types/news';

/**
 * All news comes from our backend, which only serves summaries that passed the
 * editorial guardrails. The app never calls an AI model or holds API keys.
 */
export const BACKEND_URL = (process.env.EXPO_PUBLIC_BACKEND_URL ?? '').replace(/\/$/, '');

const LAST_GOOD_PREFIX = 'news_last_good_v2_';
const REQUEST_TIMEOUT_MS = 12_000;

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
  image_url: string | null;
  sources?: SourceRef[] | null;
  source_count?: number | null;
  kind?: 'brief' | 'deep' | null;
  body_hindi?: string | null;
}

function toArticle(row: BackendRow): NewsArticle {
  return {
    id: row.id,
    title: row.title,
    titleHindi: row.title_hindi ?? row.title,
    summaryHindi: row.summary_hindi ?? '',
    url: row.url,
    imageUrl: row.image_url ?? undefined,
    source: row.source,
    category: row.category,
    publishedAt: row.published_at ?? row.created_at ?? '',
    createdAt: row.created_at ?? undefined,
    isBookmarked: false,
    isNew: false,
    sources: row.sources ?? undefined,
    sourceCount: row.source_count ?? 1,
    kind: row.kind ?? 'brief',
    bodyHindi: row.body_hindi ?? undefined,
  };
}

async function fetchWithTimeout(url: string, init?: RequestInit): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

export interface FeedResult {
  articles: NewsArticle[];
  offline: boolean;      // true when served from the on-device copy
  savedAt?: number;      // when the on-device copy was saved
}

/** Fetch a category; on network failure fall back to the last good copy on the phone. */
export async function fetchFeed(categoryId: string, limit = 50): Promise<FeedResult> {
  const key = LAST_GOOD_PREFIX + categoryId;
  try {
    if (!BACKEND_URL) throw new Error('EXPO_PUBLIC_BACKEND_URL is not set');
    const res = await fetchWithTimeout(
      `${BACKEND_URL}/api/news?category=${encodeURIComponent(categoryId)}&limit=${limit}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { articles } = (await res.json()) as { articles: BackendRow[] };
    const mapped = articles
      .map(toArticle)
      .filter((a) => a.summaryHindi.length > 0);
    AsyncStorage.setItem(key, JSON.stringify({ data: mapped, ts: Date.now() })).catch(() => {});
    return { articles: mapped, offline: false };
  } catch (err) {
    try {
      const raw = await AsyncStorage.getItem(key);
      if (raw) {
        const { data, ts } = JSON.parse(raw) as { data: NewsArticle[]; ts: number };
        if (data?.length) return { articles: data, offline: true, savedAt: ts };
      }
    } catch {}
    throw err;
  }
}

const HISTORY_KEY = 'history_last_good_v1';

/** "आज का इतिहास" for today (India date); falls back to the last copy on the phone. */
export async function fetchHistory(): Promise<{ items: HistoryItem[]; offline: boolean }> {
  try {
    if (!BACKEND_URL) throw new Error('EXPO_PUBLIC_BACKEND_URL is not set');
    const res = await fetchWithTimeout(`${BACKEND_URL}/api/history`, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { items } = (await res.json()) as { items: HistoryItem[] };
    if (items?.length) AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(items)).catch(() => {});
    return { items: items ?? [], offline: false };
  } catch (err) {
    const raw = await AsyncStorage.getItem(HISTORY_KEY).catch(() => null);
    if (raw) return { items: JSON.parse(raw) as HistoryItem[], offline: true };
    throw err;
  }
}

/** Tell the backend a summary is wrong/offensive. Best effort; never throws. */
export async function reportArticle(articleId: string, reason: ReportReason): Promise<boolean> {
  if (!BACKEND_URL) return false;
  try {
    const res = await fetchWithTimeout(`${BACKEND_URL}/api/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articleId, reason }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ---------- Relative time in Hindi ----------

export function timeAgoHindi(dateStr: string): string {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const diff = Math.max(0, (Date.now() - d.getTime()) / 1000);
  if (diff < 60) return 'अभी';
  if (diff < 3600) return `${Math.floor(diff / 60)} मिनट पहले`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} घंटे पहले`;
  return `${Math.floor(diff / 86400)} दिन पहले`;
}
