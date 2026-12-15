import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NewsArticle, ReportReason } from '../types/news';
import { fetchFeed, reportArticle } from '../services/newsService';

const BOOKMARKS_KEY           = 'samachar_bookmarks_v2';
const BOOKMARKED_ARTICLES_KEY = 'samachar_bookmarked_articles_v2';
const FONT_SCALE_KEY          = 'samachar_font_scale';
const SEEN_IDS_KEY            = 'samachar_seen_ids_v1';
const LAST_VISIT_KEY          = 'samachar_last_visit_v1';
const HIDDEN_IDS_KEY          = 'samachar_hidden_ids_v1';

const MAX_SEEN_IDS = 500;
const MAX_HIDDEN_IDS = 300;

export type FontScale = 'normal' | 'large' | 'xlarge';

interface NewsState {
  articles: NewsArticle[];
  bookmarkedArticles: NewsArticle[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  offline: boolean;
  offlineSavedAt: number | null;
  activeCategory: string;
  bookmarkIds: Set<string>;
  hiddenIds: Set<string>;
  fontScale: FontScale;
  seenIds: Set<string>;
  lastVisitAt: string;

  loadNews: (categoryId?: string) => Promise<void>;
  refreshNews: () => Promise<void>;
  setActiveCategory: (id: string) => void;
  toggleBookmark: (article: NewsArticle) => Promise<void>;
  loadBookmarks: () => Promise<void>;
  setFontScale: (scale: FontScale) => void;
  markSeen: (id: string) => void;
  report: (article: NewsArticle, reason: ReportReason) => Promise<boolean>;
}

// Monotonic counter so a slow response for an old category never overwrites
// the feed of the category the user has since switched to.
let requestSeq = 0;

export const useNewsStore = create<NewsState>((set, get) => ({
  articles: [],
  bookmarkedArticles: [],
  loading: false,
  refreshing: false,
  error: null,
  offline: false,
  offlineSavedAt: null,
  activeCategory: 'all',
  bookmarkIds: new Set(),
  hiddenIds: new Set(),
  fontScale: 'normal',
  seenIds: new Set(),
  lastVisitAt: '',

  setFontScale: (scale) => {
    set({ fontScale: scale });
    AsyncStorage.setItem(FONT_SCALE_KEY, scale).catch(() => {});
  },

  setActiveCategory: (id) => {
    if (get().activeCategory === id) return;
    set({ activeCategory: id, articles: [], loading: true, error: null });
    get().loadNews(id);
  },

  markSeen: (id) => {
    const { seenIds, articles } = get();
    if (seenIds.has(id)) return;
    let next = new Set(seenIds).add(id);
    if (next.size > MAX_SEEN_IDS) next = new Set([...next].slice(-MAX_SEEN_IDS));
    set({
      seenIds: next,
      articles: articles.map((a) => (a.id === id ? { ...a, isNew: false } : a)),
    });
    AsyncStorage.setItem(SEEN_IDS_KEY, JSON.stringify([...next])).catch(() => {});
  },

  loadNews: async (categoryId?: string) => {
    const catId = categoryId ?? get().activeCategory;
    const seq = ++requestSeq;
    if (catId === 'history') { // rendered by HistoryView, which loads its own data
      set({ articles: [], loading: false, error: null, offline: false });
      return;
    }
    set({ loading: true, error: null });

    // "New" = ingested after the previous session started and not yet seen.
    const { lastVisitAt, seenIds, bookmarkIds, hiddenIds } = get();
    const now = new Date().toISOString();
    set({ lastVisitAt: now });
    AsyncStorage.setItem(LAST_VISIT_KEY, now).catch(() => {});

    try {
      const { articles, offline, savedAt } = await fetchFeed(catId, 50);
      if (seq !== requestSeq) return;
      set({
        articles: articles
          .filter((a) => !hiddenIds.has(a.id))
          .map((a) => ({
            ...a,
            isBookmarked: bookmarkIds.has(a.id),
            isNew: !offline && !!a.createdAt && !!lastVisitAt && a.createdAt > lastVisitAt && !seenIds.has(a.id),
          })),
        loading: false,
        error: null,
        offline,
        offlineSavedAt: savedAt ?? null,
      });
    } catch {
      if (seq !== requestSeq) return;
      set({
        loading: false,
        offline: false,
        error: 'समाचार लोड नहीं हो सके। इंटरनेट कनेक्शन जांचें और फिर से प्रयास करें।',
      });
    }
  },

  refreshNews: async () => {
    set({ refreshing: true });
    await get().loadNews(get().activeCategory);
    set({ refreshing: false });
  },

  loadBookmarks: async () => {
    try {
      const [idsRaw, articlesRaw, fontScaleRaw, seenRaw, lastVisitRaw, hiddenRaw] = await Promise.all([
        AsyncStorage.getItem(BOOKMARKS_KEY),
        AsyncStorage.getItem(BOOKMARKED_ARTICLES_KEY),
        AsyncStorage.getItem(FONT_SCALE_KEY),
        AsyncStorage.getItem(SEEN_IDS_KEY),
        AsyncStorage.getItem(LAST_VISIT_KEY),
        AsyncStorage.getItem(HIDDEN_IDS_KEY),
      ]);
      const fs = fontScaleRaw as FontScale | null;
      set({
        bookmarkIds: new Set<string>(idsRaw ? JSON.parse(idsRaw) : []),
        bookmarkedArticles: articlesRaw ? JSON.parse(articlesRaw) : [],
        seenIds: new Set<string>(seenRaw ? JSON.parse(seenRaw) : []),
        hiddenIds: new Set<string>(hiddenRaw ? JSON.parse(hiddenRaw) : []),
        lastVisitAt: lastVisitRaw ?? '',
        ...(fs === 'normal' || fs === 'large' || fs === 'xlarge' ? { fontScale: fs } : {}),
      });
    } catch {}
  },

  toggleBookmark: async (article) => {
    const { bookmarkIds, bookmarkedArticles } = get();
    const isBookmarked = bookmarkIds.has(article.id);
    const newIds = new Set(bookmarkIds);
    let newList: NewsArticle[];
    if (isBookmarked) {
      newIds.delete(article.id);
      newList = bookmarkedArticles.filter((a) => a.id !== article.id);
    } else {
      newIds.add(article.id);
      newList = [{ ...article, isBookmarked: true, isNew: false }, ...bookmarkedArticles];
    }
    set({
      bookmarkIds: newIds,
      bookmarkedArticles: newList,
      articles: get().articles.map((a) =>
        a.id === article.id ? { ...a, isBookmarked: !isBookmarked } : a
      ),
    });
    try {
      await AsyncStorage.multiSet([
        [BOOKMARKS_KEY, JSON.stringify([...newIds])],
        [BOOKMARKED_ARTICLES_KEY, JSON.stringify(newList)],
      ]);
    } catch {}
  },

  // Report = hide it for this user immediately + tell the backend.
  report: async (article, reason) => {
    let hidden = new Set(get().hiddenIds).add(article.id);
    if (hidden.size > MAX_HIDDEN_IDS) hidden = new Set([...hidden].slice(-MAX_HIDDEN_IDS));
    set({ hiddenIds: hidden, articles: get().articles.filter((a) => a.id !== article.id) });
    AsyncStorage.setItem(HIDDEN_IDS_KEY, JSON.stringify([...hidden])).catch(() => {});
    return reportArticle(article.id, reason);
  },
}));
