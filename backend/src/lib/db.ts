import { neon } from '@neondatabase/serverless';

export function getDb() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  return neon(process.env.DATABASE_URL);
}

export async function initSchema() {
  const db = getDb();
  await db`
    CREATE TABLE IF NOT EXISTS articles (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      url           TEXT UNIQUE NOT NULL,
      category      TEXT NOT NULL,
      title         TEXT NOT NULL,
      title_hindi   TEXT,
      summary_hindi TEXT,
      source        TEXT NOT NULL,
      published_at  TIMESTAMPTZ,
      created_at    TIMESTAMPTZ DEFAULT NOW()
    )
  `;
  await db`
    CREATE INDEX IF NOT EXISTS idx_articles_category_created
      ON articles(category, created_at DESC)
  `;
}
