import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NewsArticle } from '../types/news';
import { CATEGORIES, getCategoryById } from '../constants/categories';
import { fetchGoogleNews, fetchOgImage } from '../services/newsService';
import { summarizeInHindi } from '../services/geminiService';

const BOOKMARKS_KEY = 'samachar_bookmarks_v2';
const BOOKMARKED_ARTICLES_KEY = 'samachar_bookmarked_articles_v2';

interface NewsState {
  articles: NewsArticle[];
  bookmarkedArticles: NewsArticle[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  activeCategory: string;
  bookmarkIds: Set<string>;

  // Actions
  loadNews: (categoryId?: string, forceRefresh?: boolean) => Promise<void>;
  refreshNews: () => Promise<void>;
  setActiveCategory: (id: string) => void;
  toggleBookmark: (article: NewsArticle) => Promise<void>;
  loadBookmarks: () => Promise<void>;
  updateArticle: (id: string, patch: Partial<NewsArticle>) => void;
}

export const useNewsStore = create<NewsState>((set, get) => ({
  articles: [],
  bookmarkedArticles: [],
  loading: false,
  refreshing: false,
  error: null,
  activeCategory: 'all',
  bookmarkIds: new Set(),

  updateArticle: (id, patch) =>
    set((state) => ({
      articles: state.articles.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    })),

  setActiveCategory: (id) => {
    if (get().activeCategory === id) return;
    set({ activeCategory: id, articles: [], loading: true });
    get().loadNews(id);
  },

  loadNews: async (categoryId?: string, forceRefresh = false) => {
    const catId = categoryId ?? get().activeCategory;
    const cat = getCategoryById(catId);

    set({ loading: true, error: null });

    // Clear cache key if force refreshing
    if (forceRefresh) {
      try {
        await AsyncStorage.removeItem(`news_cache_v2_${catId}`);
      } catch {}
    }

    try {
      const bookmarkIds = get().bookmarkIds;
      const rawArticles = await fetchGoogleNews(cat.id, cat.rssUrl);

      const articles = rawArticles.map((a) => ({
        ...a,
        isBookmarked: bookmarkIds.has(a.id),
      }));

      set({ articles, loading: false, error: null });

      // Background: enrich articles with images + Gemini summaries
      articles.forEach((article, idx) => {
        // Stagger requests to avoid hammering APIs
        const delay = idx * 300;

        // Fetch og:image if not in RSS
        if (!article.imageUrl) {
          setTimeout(async () => {
            const url = await fetchOgImage(article.url);
            if (url) get().updateArticle(article.id, { imageUrl: url });
          }, delay);
        }

        // Gemini summarization (first 15 articles)
        if (idx < 15) {
          setTimeout(async () => {
            try {
              const { titleHindi, summaryHindi } = await summarizeInHindi(
                article.title,
                article.description,
                article.id
              );
              get().updateArticle(article.id, { titleHindi, summaryHindi, summaryLoading: false });
            } catch {
              get().updateArticle(article.id, { summaryLoading: false });
            }
          }, delay + 200);
        } else {
          get().updateArticle(article.id, { summaryLoading: false });
        }
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      set({ error: `समाचार लोड नहीं हो सके: ${msg}`, loading: false });
    }
  },

  refreshNews: async () => {
    set({ refreshing: true });
    await get().loadNews(get().activeCategory, true);
    set({ refreshing: false });
  },

  loadBookmarks: async () => {
    try {
      const [idsRaw, articlesRaw] = await Promise.all([
        AsyncStorage.getItem(BOOKMARKS_KEY),
        AsyncStorage.getItem(BOOKMARKED_ARTICLES_KEY),
      ]);
      const ids: string[] = idsRaw ? JSON.parse(idsRaw) : [];
      const bookmarkedArticles: NewsArticle[] = articlesRaw ? JSON.parse(articlesRaw) : [];
      set({ bookmarkIds: new Set(ids), bookmarkedArticles });
    } catch {}
  },

  toggleBookmark: async (article) => {
    const { bookmarkIds, bookmarkedArticles } = get();
    const isBookmarked = bookmarkIds.has(article.id);

    const newIds = new Set(bookmarkIds);
    let newBookmarkedArticles: NewsArticle[];

    if (isBookmarked) {
      newIds.delete(article.id);
      newBookmarkedArticles = bookmarkedArticles.filter((a) => a.id !== article.id);
    } else {
      newIds.add(article.id);
      newBookmarkedArticles = [{ ...article, isBookmarked: true }, ...bookmarkedArticles];
    }

    set({
      bookmarkIds: newIds,
      bookmarkedArticles: newBookmarkedArticles,
      articles: get().articles.map((a) =>
        a.id === article.id ? { ...a, isBookmarked: !isBookmarked } : a
      ),
    });

    try {
      await AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify([...newIds]));
      await AsyncStorage.setItem(BOOKMARKED_ARTICLES_KEY, JSON.stringify(newBookmarkedArticles));
    } catch {}
  },
}));
