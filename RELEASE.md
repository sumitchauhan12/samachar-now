# Releasing SamacharGram

## How it works

| What | Where it runs | Trigger |
|---|---|---|
| Typecheck, bundle, backend tests, guardrail tests | GitHub Actions — `ci.yml` | every push / PR |
| Deploy backend | Vercel Git integration (root dir `backend`) | push to `main` |
| After each production deploy: one refresh + health check | GitHub Actions — `deploy-backend.yml` | Vercel deployment event |
| News refresh every 30 min + freshness alarm (re-enables itself so GitHub can't switch it off again) | GitHub Actions — `refresh-news.yml` | schedule |
| EAS builds (test APK + Play AAB) → Maestro E2E on a free GitHub Android emulator → `eas submit` to Play **closed testing** | GitHub Actions — `release.yml` | push a tag `v*`, or Actions → Release Android → Run workflow |
| Re-run all E2E flows without releasing | GitHub Actions — `release.yml` with *Submit* unticked (can reuse existing EAS build IDs) | manual |

Nothing reaches Play unless every Maestro flow in `.maestro/` passes.

## Ship a release

```bash
# bump "version" in app.json (versionCode is auto-incremented by EAS)
git commit -am "release: v1.2.0"
git tag v1.2.0
git push origin main --tags
```

Watch it under GitHub → Actions → Release Android. Test screenshots/logs are attached to each run as `maestro-results`.
(EAS Workflows' own Maestro jobs need a paid Expo plan, so tests run on GitHub instead.)

## One-time setup (owner only — needs your logins)

1. **EXPO_TOKEN** GitHub secret: expo.dev → Account settings → Access tokens → create → GitHub repo → Settings → Secrets → Actions → `EXPO_TOKEN`.
2. **Play upload key for EAS** (done Dec 2026): Google Cloud console → create a service account →
   Play Console → Users and permissions → invite its email with *Release to testing tracks* +
   *Release apps to production* for SamacharGram → download its JSON key →
   expo.dev → project → Credentials → Android → *Google Service Account Key for Play Store submissions* → upload.
   Never commit the JSON.
3. **GitHub repo secrets** (Settings → Secrets → Actions):
   - `BACKEND_URL` = `https://backend-one-indol-18.vercel.app` (already set)
   - `CRON_SECRET` (already set; must match the Vercel env var)
4. Optional: in Vercel set `GROQ_MODEL=openai/gpt-oss-120b` for better Hindi if your Groq limits allow
   (default `openai/gpt-oss-20b`; the old llama models were shut down by Groq on 16 Aug 2026 — that is what froze the feed).

## Getting to Production (new personal Play account rule)

Production access needs a closed test with **≥12 testers opted in for 14 days in a row**.
1. Play Console → Testing → Closed testing (Alpha) → Testers → add a Google Group or email list with 12+ real people.
2. Send them the opt-in link; each must accept *and* install from Play.
3. Keep them opted in for 14 days, push at least one update during that time, collect feedback.
4. Dashboard → *Apply for production*.

## Content guardrails (backend)

Every summary must pass `backend/src/lib/guardrails.ts` before it is served:
- written only from the real article text (≥250 chars) — never from a headline alone
- 40–80 words, mostly Devanagari, no speculation or opinion words
- every number in the summary appears in the source
- not copied verbatim (≤50 % shared 6-word runs)
- live blogs, digests, horoscopes, galleries, sponsored and promotional items are skipped
- suicide stories get no method detail + Tele-MANAS 14416 line; no identification of
  sexual-violence victims or minors; communal stories stick to official statements
- users can report any summary; 3 reports hide it for everyone

Only rows with `status = 'published'` are ever served. Rejections and reasons are stored
(`status = 'rejected'`, `reject_reason`) and returned by each refresh run.
