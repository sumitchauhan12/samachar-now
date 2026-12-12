export interface NewsArticle {
  id: string;
  title: string;          // original headline from the publisher
  titleHindi: string;     // AI-written Hindi headline
  summaryHindi: string;   // AI-written ~60-word Hindi summary
  url: string;            // publisher's article
  imageUrl?: string;
  source: string;
  category: string;
  publishedAt: string;
  createdAt?: string;     // when the backend ingested this article
  isBookmarked: boolean;
  isNew?: boolean;        // true if created after user's last visit
}

export interface Category {
  id: string;
  nameHindi: string;
  nameEnglish: string;
  emoji: string;
  color: string;
}

export type ReportReason = 'wrong_info' | 'offensive' | 'misleading_title' | 'other';
