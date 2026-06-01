# SamacharNow (समाचार नाउ) — Design Spec
*Date: 2026-06-01*

## Overview
A Hindi news app for Android, styled like Inshorts — full-screen vertical swipeable cards showing 60-word summaries. News is sourced from Google News RSS; summaries are generated in real-time using Google Gemini API.

## Better than Inshorts
| Feature | Inshorts | SamacharNow |
|---------|----------|-------------|
| Summarization | Manual editors | AI (Gemini 2.0 Flash Lite) |
| Source | Curated | Live Google News RSS |
| Categories | ~12 | 8 Hindi categories |
| Dark mode | Yes | Yes (AMOLED black) |
| Share | Yes | WhatsApp/any app |
| Bookmarks | Yes | Yes (offline) |
| Image fetch | Curated | og:image auto-fetch |

## Architecture

### Data Flow
```
Google News RSS (per category)
  → RSS Parser (regex, no deps)
  → NewsArticle[] (cached 30 min in AsyncStorage)
  → Gemini API (60-word Hindi summary, cached forever)
  → Zustand store
  → FlatList (pagingEnabled, full-screen cards)
```

### Tech Stack
- **Framework**: Expo SDK 56 + React Native 0.85 + TypeScript
- **Navigation**: expo-router (file-based, tab layout)
- **State**: Zustand v5 (simple, no boilerplate)
- **News source**: Google News RSS `https://news.google.com/rss?hl=hi&gl=IN&ceid=IN:hi`
- **AI**: Gemini 2.0 Flash Lite via REST API (fast, free tier: 15 req/min)
- **Caching**: AsyncStorage (news: 30 min, summaries: permanent, og:images: 12 hr)
- **Animations**: Reanimated v4 + Worklets v0.9

### File Structure
```
app/
  _layout.tsx           Root: GestureHandlerRootView + initial data load
  (tabs)/
    _layout.tsx         Tab nav: समाचार | श्रेणी | बुकमार्क
    index.tsx           Home: FlatList pagingEnabled full-screen cards
    categories.tsx      2-column grid of 8 categories
    bookmarks.tsx       Saved articles list

components/
  NewsCard.tsx          Full-screen card: image, headline, 60-word summary, actions
  CategoryBar.tsx       Horizontal pill scroll filter bar
  LoadingCard.tsx       Animated skeleton loader

services/
  newsService.ts        Google News RSS fetch + parse + og:image extract
  geminiService.ts      Gemini REST API + rate-limit guard + caching

store/
  newsStore.ts          Zustand store: articles, bookmarks, category state

constants/
  categories.ts         8 categories with Hindi names, RSS URLs, colors
  colors.ts             Dark AMOLED palette, accent: #FF6B00 (saffron)

types/
  news.ts               NewsArticle, Category interfaces
```

## UI Design

### NewsCard (index.tsx)
- **Top 42%**: Article image with gradient overlay. Fallback: category-colored gradient with emoji.
- **Category chip** (top-left) + **Article counter** (top-right) overlay on image
- **Source + time** at image bottom
- **Headline** (20px bold, Hindi)
- **Accent divider** (2px colored bar)
- **60-word summary** (15px, gray) or loading spinner
- **Action bar**: "पूरी खबर पढ़ें" → opens URL | 🔖 bookmark | ↗ share

### Navigation
- Bottom tabs: 📰 समाचार | 🗂️ श्रेणी | 🔖 बुकमार्क
- Background is #0A0A0A (AMOLED black)
- Accent: #FF6B00 (saffron orange — Indian colors)

## Categories
| ID | Hindi | RSS Topic |
|----|-------|-----------|
| all | सभी | General |
| india | देश | NATION |
| world | दुनिया | WORLD |
| sports | खेल | SPORTS |
| entertainment | मनोरंजन | ENTERTAINMENT |
| tech | तकनीक | TECHNOLOGY |
| business | व्यापार | BUSINESS |
| health | स्वास्थ्य | HEALTH |

## Environment Variables
```
EXPO_PUBLIC_GEMINI_API_KEY=   # Required for Hindi summaries
                               # Get free at https://aistudio.google.com/app/apikey
```
Without this key the app shows raw article titles/descriptions as fallback.

## Build
```bash
# Development (with Expo Go or dev client)
npm run android

# Preview APK (requires EAS account)
npm run build:android

# Export for standalone APK
npx expo export --platform android
```
