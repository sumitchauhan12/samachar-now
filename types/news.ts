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
  createdAt?: string;   // when the backend ingested this article
  isBookmarked: boolean;
  summaryLoading: boolean;
  isNew?: boolean;      // true if created after user's last visit
}

export interface Category {
  id: string;
  nameHindi: string;
  nameEnglish: string;
  icon: string;
  rssUrls: string[];  // Multiple feeds per category for better quality
  color: string;
  gradient: [string, string];
}
