import { neon } from '@neondatabase/serverless';

export function getDb() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  return neon(process.env.DATABASE_URL);
}

let schemaReady: Promise<void> | null = null;

/** Idempotent schema setup + migrations. Cached per warm function instance. */
export function initSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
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
      // v2: grounded pipeline. Rows from v1 have status NULL and are never served
      // (their summaries were generated from headlines only).
      await db`ALTER TABLE articles ADD COLUMN IF NOT EXISTS image_url TEXT`;
      await db`ALTER TABLE articles ADD COLUMN IF NOT EXISTS status TEXT`;
      await db`ALTER TABLE articles ADD COLUMN IF NOT EXISTS reject_reason TEXT`;
      await db`ALTER TABLE articles ADD COLUMN IF NOT EXISTS report_count INT NOT NULL DEFAULT 0`;
      await db`
        CREATE INDEX IF NOT EXISTS idx_articles_category_created
          ON articles(category, created_at DESC)
      `;
      await db`
        CREATE INDEX IF NOT EXISTS idx_articles_status_created
          ON articles(status, created_at DESC)
      `;
      await db`
        CREATE TABLE IF NOT EXISTS reports (
          id          BIGSERIAL PRIMARY KEY,
          article_id  UUID NOT NULL,
          reason      TEXT NOT NULL,
          created_at  TIMESTAMPTZ DEFAULT NOW()
        )
      `;
    })().catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  return schemaReady;
}

/** Articles with this many user reports are hidden until reviewed. */
export const HIDE_AFTER_REPORTS = 3;
