# Samachar Now — Design Document

## What it is

A Hindi news app for Indian users. News is fetched from RSS feeds, summarized into clean Hindi using an LLM, and served from a shared database so every user gets instant results — no per-user API calls, no latency from on-device AI.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        MOBILE APP (Expo)                        │
│                                                                 │
│  NewsStore ──fetch──► Backend API ──► Neon DB (pre-summarized)  │
│      │                                                          │
│      └── fallback ──► Google News RSS ──► Groq (on-device)     │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                     BACKEND (Vercel, Singapore)                 │
│                                                                 │
│  GitHub Actions (every 30 min)                                  │
│      │                                                          │
│      └──► POST /api/cron/refresh                                │
│               │                                                 │
│               ├── fetch RSS (9 categories × 1–3 feeds)         │
│               ├── deduplicate against DB                        │
│               ├── Groq: summarize new articles → Hindi          │
│               ├── upsert to Neon DB                             │
│               └── prune to 30 per category                      │
│                                                                 │
│  GET /api/news?category=india&limit=25                          │
│      └── SELECT from articles ORDER BY created_at DESC          │
└─────────────────────────────────────────────────────────────────┘
```

---

## Infrastructure

| Component | Service | Region | Why |
|-----------|---------|--------|-----|
| Mobile app | Expo (React Native) | — | Cross-platform, OTA updates |
| Backend API | Vercel Functions | `sin1` Singapore | Closest available to India |
| Database | Neon (PostgreSQL) | `aws-ap-southeast-1` Singapore | Collocated with Vercel |
| LLM (backend) | Groq Llama 3.3 70B | — | Fast, cheap, Hindi quality |
| LLM (fallback) | Groq Llama 3.3 70B | — | Same model, runs on-device if backend down |
| Cron trigger | GitHub Actions | — | Vercel Hobby only allows daily crons; GH Actions is free at 30-min interval |

---

## Database Schema

```sql
CREATE TABLE articles (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  url           TEXT UNIQUE NOT NULL,      -- deduplication key
  category      TEXT NOT NULL,             -- india, sports, tech, etc.
  title         TEXT NOT NULL,             -- original English title
  title_hindi   TEXT,                      -- Groq-translated Hindi title
  summary_hindi TEXT,                      -- 80-word Hindi summary
  source        TEXT NOT NULL,             -- e.g. "NDTV Hindi"
  published_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_articles_category_created ON articles(category, created_at DESC);
```

**Retention policy:** 30 articles per category. The cron prunes old rows after every refresh — total max 270 rows (9 categories × 30).

---

## News Categories and Sources

| Category | RSS feeds |
|----------|-----------|
| all | Google News Hindi top stories |
| india | Google News India + NDTV Hindi |
| world | Google News World |
| sports | Google News Sports + NDTV Sports Hindi |
| entertainment | Google News Entertainment + Amar Ujala |
| tech | Google News Tech Hindi |
| business | Google News Business + Amar Ujala Business |
| health | Google News Health Hindi |
| uttarakhand | Amar Ujala Uttarakhand |

---

## Data Flow: Happy Path (backend available)

```
1. App opens → NewsStore.loadNews("india")
2. fetchFromBackend("india") → GET /api/news?category=india&limit=25
3. Backend queries Neon → returns articles with title_hindi + summary_hindi already set
4. Articles render immediately (summaryLoading: false)
```

No Groq call from the mobile app. No per-user cost.

## Data Flow: Fallback (backend down)

```
1. fetchFromBackend() throws → caught, falls through
2. fetchGoogleNews("india", rssUrl) → parse RSS directly
3. Articles shown with summaryLoading: true
4. Background: fetchArticleContent() + summarizeInHindi() per article (Groq)
5. updateArticle() patches each card as summaries complete
```

The fallback ensures the app works even if the backend is down, with a degraded experience (loading spinners on summaries).

---

## Refresh Cycle

```
GitHub Actions cron (*/30 * * * *)
    └── curl POST /api/cron/refresh -H "Authorization: Bearer $CRON_SECRET"
            └── Authorization check (CRON_SECRET env var)
            └── initSchema() — creates table if not exists (idempotent)
            └── fetchAllCategories() — RSS fetch, ~225 raw articles
            └── deduplication — SELECT existing URLs, filter new-only
            └── summarizeBatch() — 6-worker concurrent Groq pool
            └── upsert new articles
            └── prune (keep 30 per category)
```

**Why GitHub Actions instead of Vercel Cron?**
Vercel Hobby plan enforces a minimum 24-hour cron interval. GitHub Actions is free and supports `*/30 * * * *` (every 30 minutes).

**Why `maxDuration = 300` on the cron route?**
Vercel Functions time out at 300s by default. With 6-worker Groq concurrency and ~25 new articles per run, the summarization batch completes in ~20–40s in practice. The 300s cap is a safety ceiling.

---

## Summarization Prompt

The same prompt is used for both backend (server-side) and fallback (on-device):

```
Translate and summarize this Indian news article into Hindi.
OUTPUT FORMAT (strictly follow):
TITLE: [Hindi title, keep proper nouns/names in their original form]
SUMMARY: [80 words max, pure Hindi, no English words except proper nouns and numbers]

Title: ${title}
Content: ${description}
```

**Design choices:**
- 80-word cap keeps cards scannable on mobile
- "Pure Hindi" instruction prevents code-switching (mixing Hindi/English)
- Proper nouns kept in original form so names like "Modi", "Google", "Paris" don't get transliterated inconsistently

---

## Mobile App Structure

```
app/
  (tabs)/
    index.tsx          — Home feed (Pager-based card swipe)
    bookmarks.tsx      — Saved articles
    _layout.tsx        — Tab bar

components/
  NewsCard.tsx         — Full-screen swipeable card
  SearchBar.tsx        — (future)

store/
  newsStore.ts         — Zustand: articles, bookmarks, font scale

services/
  newsService.ts       — fetchFromBackend() + fetchGoogleNews() fallback
  geminiService.ts     — Groq summarization (fallback only)

constants/
  categories.ts        — 9 categories with RSS URLs
  colors.ts            — light "paper" palette (docs/design/LIGHT_THEME.md)
```

### Card Layout

```
┌──────────────────────────────┐
│  Category pill  Source  Time │  ← header row
├──────────────────────────────┤
│                              │
│   Hindi Headline             │  ← large bold text (26–32px)
│                              │
│   Hindi Summary              │  ← body text (19–25px)
│                              │
│   Read more →                │
├──────────────────────────────┤
│  ★ Save  💬 WhatsApp  ⇧ Share│  ← action bar
└──────────────────────────────┘
```

**Card height:** `screenHeight - statusBarHeight - tabBarHeight - appHeaderHeight - categoryBarHeight`

### Share Format

WhatsApp and system share sends only:
```
*[Hindi Title]*

📰 समाचारग्राम पर पढ़ें:
https://play.google.com/store/apps/details?id=com.samachar.now
```

Rationale: sharing the full summary creates long messages. A short title + app link drives installs and keeps the message readable.

---

## Font Scale

Three sizes (user-toggleable via A+/A- buttons on card):

| Scale | Headline | Summary |
|-------|----------|---------|
| normal | 26px / 38lh | 19px / 33lh |
| large | 29px / 42lh | 22px / 37lh |
| xlarge | 32px / 46lh | 25px / 41lh |

Persisted via AsyncStorage.

---

## Security

| Concern | Mitigation |
|---------|-----------|
| Groq API key exposed in mobile app | Moved to backend. App no longer needs GROQ key for happy path. |
| Cron endpoint open to anyone | `Authorization: Bearer CRON_SECRET` header required. Returns 401 otherwise. |
| Database credentials | Only in Vercel env vars and local `.env.local` (gitignored). |
| EXPO_PUBLIC_* vars (client-visible) | Only `EXPO_PUBLIC_BACKEND_URL` — the URL is not sensitive. |

---

## Cost Model (Vercel Hobby + Neon Free + Groq Free)

| Resource | Usage | Cost |
|----------|-------|------|
| Neon | ≤270 rows, ~0.1 MB | Free tier |
| Vercel Functions | ~48 cron calls/day + user reads | Free tier |
| Groq | ~25 articles × 48 runs/day = ~1,200 calls/day | Free tier (14,400 req/day limit) |
| GitHub Actions | 48 runs/day × ~10s each | Free tier |

Total infrastructure cost: **$0/month** on free tiers.

---

## Future Work

- **Push notifications** — alert users when breaking news is added
- **Personalisation** — let users pick preferred categories; sort feed by preference
- **Mumbai Neon** — Neon doesn't currently offer `ap-south-1`; migrate when available
- **Custom domain** for backend (e.g. `api.samacharapp.in`) instead of Vercel subdomain
- **Image support** — extract og:image server-side and store URL in DB
- **Trending** — surface articles with most shares/opens
