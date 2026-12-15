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
  sources?: SourceRef[];  // every publisher that carried this story (verified badge)
  sourceCount?: number;
  kind?: 'brief' | 'deep';
  bodyHindi?: string;     // in-depth explainer: "## heading\ntext" sections
}

export interface SourceRef {
  source: string;
  url: string;
}

export interface HistoryItem {
  year: number;
  textHindi: string;
  textEnglish: string;
  wikiUrl: string | null;
  imageUrl: string | null;
}

export interface Category {
  id: string;
  nameHindi: string;
  nameEnglish: string;
  emoji: string;
  color: string;
}

export type ReportReason = 'wrong_info' | 'offensive' | 'misleading_title' | 'other';
