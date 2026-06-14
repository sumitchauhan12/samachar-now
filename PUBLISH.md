# Publishing समाचार नाउ to Google Play Store

## One-time Setup (do this once)

### Step 1 — Install EAS CLI
```bash
npm install -g eas-cli
eas login          # create free account at expo.dev
eas init           # links this project, fills in projectId in app.json
```

### Step 2 — Add your Gemini API key as a build secret
```bash
eas secret:create \
  --scope project \
  --name EXPO_PUBLIC_GEMINI_API_KEY \
  --value "your_gemini_api_key_here"
```
Get your free key at: https://aistudio.google.com/app/apikey

### Step 3 — Create a Google Play Developer account
- URL: https://play.google.com/console/signup
- One-time fee: $25
- Takes 24–48 hours to verify

### Step 4 — Create the app in Play Console
1. Go to Play Console → "Create app"
2. App name: **समाचार नाउ**
3. Language: Hindi
4. App type: App
5. Free
6. Fill in the store listing (see `docs/play-store-listing.md`)

### Step 5 — Host your Privacy Policy (free with GitHub Pages)
```bash
# Push docs/privacy/index.html to GitHub
# Then enable GitHub Pages on the repo
# URL will be: https://YOUR_USERNAME.github.io/samachar-now/privacy/
# Add this URL to Play Console under "Privacy policy"
```

### Step 6 — Create a Google Service Account (for automated upload)
1. Go to Play Console → Setup → API access
2. Link to a Google Cloud Project
3. Create a Service Account with "Release manager" role
4. Download the JSON key → save as `google-service-account.json` in project root
5. Grant the service account access in Play Console

---

## Every Release

### Build production AAB
```bash
eas build --platform android --profile production
# Takes ~10-15 min on EAS servers
# Downloads a .aab file when done
```

### Submit to Play Store
```bash
eas submit --platform android --latest
# Uploads to "Internal testing" track by default
# Review in Play Console, then promote to Production
```

### Or manually upload
1. Download the .aab from EAS dashboard
2. Go to Play Console → Release → Internal testing → Create new release
3. Upload the .aab
4. Add release notes in Hindi:
   ```
   • पहला संस्करण
   • Google News से 60-शब्दी हिंदी सारांश
   • 8 श्रेणियाँ: देश, दुनिया, खेल और अधिक
   ```
5. Review and roll out

---

## Release Tracks (in order of strictness)

| Track | Who can see it | Use for |
|-------|---------------|---------|
| Internal | Up to 100 testers you invite | Testing before release |
| Closed (Alpha) | Invited users | Wider testing |
| Open (Beta) | Anyone who opts in | Pre-launch |
| Production | Everyone | Live release |

**Recommended flow**: Internal → Production (skip alpha/beta for v1.0)

---

## Checklist before going live

- [ ] App icon looks good (check in Play Console preview)
- [ ] At least 2 phone screenshots uploaded
- [ ] Feature graphic uploaded (1024×500 PNG)
- [ ] Privacy policy URL added
- [ ] Short description filled (Hindi + English)
- [ ] Full description filled
- [ ] Content rating questionnaire completed
- [ ] Gemini API key set as EAS secret
- [ ] Tested on a real Android device

---

## Version bumping for future updates

The `"autoIncrement": "version"` in eas.json will automatically bump
the version for each production build. You can also set it manually in app.json:
```json
"version": "1.1.0",      // shown to users
"versionCode": 2          // internal, must always increase
```
