import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL!);

export default sql;

export async function initSchema() {
  await sql`
    CREATE TABLE IF NOT EXISTS articles (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      url         TEXT UNIQUE NOT NULL,
      category    TEXT NOT NULL,
      title       TEXT NOT NULL,
      title_hindi TEXT,
      summary_hindi TEXT,
      source      TEXT NOT NULL,
      published_at TIMESTAMPTZ,
      created_at  TIMESTAMPTZ DEFAULT NOW()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_articles_category_created
      ON articles(category, created_at DESC)
  `;
}
