export interface NewsArticle {
  id: string;
  title: string;
  titleHindi: string;
  summaryHindi: string;
  description: string;
  url: string;
  imageUrl?: string;
  source: string;
  category: string;
  publishedAt: string;
  isBookmarked: boolean;
  summaryLoading: boolean;
}

export interface Category {
  id: string;
  nameHindi: string;
  nameEnglish: string;
  icon: string;
  rssUrl: string;
  color: string;
  gradient: [string, string];
}
