import postgres from 'postgres';

/**
 * SamacharGram's own database: Supabase Postgres in Mumbai (POSTGRES_URL, the
 * pooled connection from Vercel's Supabase integration). Until Dec 2026 the
 * app shared a Neon database with Train Kahan Pahunchi; it was moved out then.
 *
 * Accepts sql`...` tagged templates and plain (text, params) calls.
 */
type Sql = {
  (strings: TemplateStringsArray, ...values: unknown[]): Promise<any[]>; // eslint-disable-line @typescript-eslint/no-explicit-any
  (text: string, params?: unknown[]): Promise<any[]>; // eslint-disable-line @typescript-eslint/no-explicit-any
};

let pg: ReturnType<typeof postgres> | null = null;

export function getDb(): Sql {
  if (!process.env.POSTGRES_URL) throw new Error('POSTGRES_URL is not set');
  if (!pg) {
    // Transaction pooler (port 6543) → no prepared statements; one connection per function instance.
    pg = postgres(process.env.POSTGRES_URL, { prepare: false, max: 1, ssl: 'require', idle_timeout: 20 });
  }
  const sql = pg;
  return ((first: TemplateStringsArray | string, ...rest: unknown[]) =>
    typeof first === 'string'
      ? sql.unsafe(first, (rest[0] as never[]) ?? [])
      : sql(first, ...(rest as never[]))) as unknown as Sql;
}

let schemaReady: Promise<void> | null = null;

/** Idempotent schema setup + migrations. Cached per warm function instance. */
export function initSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = ensureSchema(getDb()).catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  return schemaReady;
}

async function ensureSchema(db: Sql): Promise<void> {
      {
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
      // v3: multi-publisher verification + in-depth explainers
      await db`ALTER TABLE articles ADD COLUMN IF NOT EXISTS sources JSONB`;
      await db`ALTER TABLE articles ADD COLUMN IF NOT EXISTS source_count INT NOT NULL DEFAULT 1`;
      await db`ALTER TABLE articles ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'brief'`;
      await db`ALTER TABLE articles ADD COLUMN IF NOT EXISTS body_hindi TEXT`;
      await db`
        CREATE TABLE IF NOT EXISTS push_tokens (
          token       TEXT PRIMARY KEY,
          created_at  TIMESTAMPTZ DEFAULT NOW(),
          last_seen   TIMESTAMPTZ DEFAULT NOW()
        )
      `;
      await db`
        CREATE TABLE IF NOT EXISTS push_log (
          id          BIGSERIAL PRIMARY KEY,
          article_id  UUID NOT NULL,
          sent_at     TIMESTAMPTZ DEFAULT NOW(),
          recipients  INT NOT NULL DEFAULT 0,
          errors      INT NOT NULL DEFAULT 0
        )
      `;
      await db`
        CREATE TABLE IF NOT EXISTS history_days (
          day         TEXT PRIMARY KEY,
          items       JSONB NOT NULL,
          created_at  TIMESTAMPTZ DEFAULT NOW()
        )
      `;
      await db`
        CREATE INDEX IF NOT EXISTS idx_articles_category_created
          ON articles(category, created_at DESC)
      `;
      await db`
        CREATE INDEX IF NOT EXISTS idx_articles_status_created
          ON articles(status, created_at DESC)
      `;
      await db`
        CREATE TABLE IF NOT EXISTS refresh_lock (
          id          INT PRIMARY KEY DEFAULT 1,
          started_at  TIMESTAMPTZ NOT NULL DEFAULT 'epoch'
        )
      `;
      await db`INSERT INTO refresh_lock (id) VALUES (1) ON CONFLICT (id) DO NOTHING`;
      await db`
        CREATE TABLE IF NOT EXISTS reports (
          id          BIGSERIAL PRIMARY KEY,
          article_id  UUID NOT NULL,
          reason      TEXT NOT NULL,
          created_at  TIMESTAMPTZ DEFAULT NOW()
        )
      `;
      {
        // Supabase exposes the public schema through its REST API with a public
        // key. Row-level security with no policies closes that door; our server
        // connects as the table owner, which RLS does not restrict.
        // Repair JSON values stored as quoted strings by the first post-move deploy (idempotent).
        await db`UPDATE articles SET sources = (sources #>> '{}')::jsonb WHERE jsonb_typeof(sources) = 'string'`;
        await db`UPDATE history_days SET items = (items #>> '{}')::jsonb WHERE jsonb_typeof(items) = 'string'`;
        for (const table of ['articles', 'push_tokens', 'push_log', 'history_days', 'refresh_lock', 'reports']) {
          await db(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
        }
      }
      }
}

/** Articles with this many user reports are hidden until reviewed. */
export const HIDE_AFTER_REPORTS = 3;

/** Refresh runs take up to ~4 min; a lock older than this is considered stale. */
const LOCK_TTL_MINUTES = 6;

/** Atomically claim the refresh lock. Returns false if a run started recently. */
export async function tryAcquireRefreshLock(): Promise<boolean> {
  await initSchema();
  const db = getDb();
  const rows = (await db`
    UPDATE refresh_lock SET started_at = NOW()
    WHERE id = 1 AND started_at < NOW() - make_interval(mins => ${LOCK_TTL_MINUTES})
    RETURNING id`) as unknown[];
  return rows.length === 1;
}
