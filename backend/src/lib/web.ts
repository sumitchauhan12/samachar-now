/** Read-side helpers for the public website (same rules as /api/news: only validated, un-flagged items). */
import { getDb, initSchema, HIDE_AFTER_REPORTS } from './db';
import type { SourceRef } from './refresh';

export interface WebStory {
  id: string;
  url: string;
  category: string;
  title_hindi: string;
  summary_hindi: string;
  body_hindi: string | null;
  source: string;
  published_at: string | null;
  created_at: string;
  image_url: string | null;
  sources: SourceRef[] | null;
  source_count: number;
  kind: 'brief' | 'deep';
}

export const SITE_URL = (process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://backend-one-indol-18.vercel.app')
).replace(/\/$/, '');

export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.samachar.now';

export const WEB_CATEGORIES: { id: string; name: string; emoji: string; color: string }[] = [
  { id: 'all', name: 'सभी', emoji: '📰', color: '#A84300' },
  { id: 'deep', name: 'विस्तार से', emoji: '📖', color: '#7C2D12' },
  { id: 'india', name: 'देश', emoji: '🇮🇳', color: '#A84300' },
  { id: 'world', name: 'दुनिया', emoji: '🌍', color: '#1D4ED8' },
  { id: 'sports', name: 'खेल', emoji: '🏆', color: '#126B34' },
  { id: 'entertainment', name: 'मनोरंजन', emoji: '🎬', color: '#7E22CE' },
  { id: 'tech', name: 'तकनीक', emoji: '💻', color: '#0B6680' },
  { id: 'business', name: 'व्यापार', emoji: '📈', color: '#8A5000' },
  { id: 'health', name: 'स्वास्थ्य', emoji: '❤️', color: '#B91C1C' },
  { id: 'uttarakhand', name: 'उत्तराखंड', emoji: '🏔️', color: '#046B4E' },
];
export const catInfo = (id: string) => WEB_CATEGORIES.find((c) => c.id === id) ?? WEB_CATEGORIES[0];

const COLS = `id, url, category, title_hindi, summary_hindi, body_hindi, source, published_at, created_at,
              image_url, sources, source_count, kind`;

export async function getStories(category: string, limit = 40): Promise<WebStory[]> {
  if (!process.env.POSTGRES_URL) return []; // CI builds have no database; pages fill in on first revalidate
  await initSchema();
  const db = getDb();
  if (category === 'deep') {
    return (await db(
      `SELECT ${COLS} FROM articles WHERE status='published' AND kind='deep' AND report_count < $1
       ORDER BY created_at DESC LIMIT $2`, [HIDE_AFTER_REPORTS, limit])) as WebStory[];
  }
  if (category === 'all') {
    return (await db(
      `SELECT ${COLS} FROM articles WHERE status='published' AND kind='brief' AND report_count < $1
       ORDER BY COALESCE(published_at, created_at) DESC LIMIT $2`, [HIDE_AFTER_REPORTS, limit])) as WebStory[];
  }
  return (await db(
    `SELECT ${COLS} FROM articles WHERE status='published' AND kind='brief' AND category=$1 AND report_count < $2
     ORDER BY COALESCE(published_at, created_at) DESC LIMIT $3`, [category, HIDE_AFTER_REPORTS, limit])) as WebStory[];
}

export async function getStory(id: string): Promise<WebStory | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !process.env.POSTGRES_URL) return null;
  await initSchema();
  const rows = (await getDb()(
    `SELECT ${COLS} FROM articles WHERE id=$1 AND status='published' AND report_count < $2`,
    [id, HIDE_AFTER_REPORTS])) as WebStory[];
  return rows[0] ?? null;
}

export function timeAgo(iso: string | null): string {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'अभी';
  if (s < 3600) return `${Math.floor(s / 60)} मिनट पहले`;
  if (s < 86400) return `${Math.floor(s / 3600)} घंटे पहले`;
  return `${Math.floor(s / 86400)} दिन पहले`;
}

export function deepSections(body: string): { heading: string; text: string }[] {
  return body.split(/\n{2,}(?=## )/).map((b) => {
    const m = b.match(/^##\s*(.+)\n([\s\S]*)$/);
    return m ? { heading: m[1].trim(), text: m[2].trim() } : { heading: '', text: b.trim() };
  }).filter((s) => s.text);
}
