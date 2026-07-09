// Source credibility ratings (1-10 scale)
// Helps users understand which sources are journalistically credible

export interface SourceRating {
  credibility: number;  // 1-10 scale: how reliable/established
  emoji: string;        // Visual indicator
}

export const SOURCE_RATINGS: Record<string, SourceRating> = {
  // Premium outlets
  'The Print': { credibility: 9, emoji: '✓' },
  'Scroll.in': { credibility: 9, emoji: '✓' },
  'The Wire': { credibility: 9, emoji: '✓' },
  'Hindustan Times': { credibility: 8, emoji: '✓' },
  'NDTV Hindi': { credibility: 8, emoji: '✓' },
  'Indian Express': { credibility: 8, emoji: '✓' },
  'Mint': { credibility: 8, emoji: '✓' },
  'Business Standard': { credibility: 8, emoji: '✓' },

  // Good regional outlets
  'Amar Ujala': { credibility: 7, emoji: '★' },
  'Dainik Bhaskar': { credibility: 7, emoji: '★' },
  'Dainik Jagran': { credibility: 7, emoji: '★' },

  // Aggregate feeds (lower credibility, mixed sources)
  'Google News': { credibility: 6, emoji: '' },
};

export function getSourceCredibility(source: string): SourceRating {
  return SOURCE_RATINGS[source] ?? { credibility: 6, emoji: '' };
}

export function formatCredibilityBadge(credibility: number): string {
  if (credibility >= 9) return '⭐⭐⭐';
  if (credibility >= 8) return '⭐⭐';
  if (credibility >= 7) return '⭐';
  return '·';
}
