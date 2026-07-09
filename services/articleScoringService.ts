import { NewsArticle } from '../types/news';
import { getSourceCredibility } from '../constants/sourceRatings';

/**
 * Score articles for ordering: combines recency + source credibility
 * Higher score = appears higher in feed
 */

interface ArticleScore {
  article: NewsArticle;
  recencyScore: number;   // 0-100: newer = higher
  credibilityScore: number; // 0-100: from source ratings
  combinedScore: number;   // final score for sorting
}

/**
 * Calculate time-decay score (newer articles score higher)
 * Max score at 0 minutes old, decays to ~10 at 24 hours
 */
function getRecencyScore(publishedAt: string): number {
  if (!publishedAt) return 50;  // Default if no date

  try {
    const published = new Date(publishedAt).getTime();
    const now = Date.now();
    const ageMinutes = (now - published) / (1000 * 60);

    // Exponential decay: fresh articles score high, decay over 24 hours
    // Score: 100 * e^(-age/360) where 360 min ≈ 6 hours for half-life
    const recencyScore = Math.max(10, 100 * Math.exp(-ageMinutes / 360));
    return recencyScore;
  } catch {
    return 50;  // Fallback if date parsing fails
  }
}

/**
 * Get source credibility score (weighted to 0-100 scale)
 */
function getCredibilityScore(source: string): number {
  const rating = getSourceCredibility(source);
  // Convert 1-10 scale to 0-100
  return Math.max(0, Math.min(100, (rating.credibility - 1) * 12.5));
}

/**
 * Calculate combined score using weighted average
 * Weights: 50% recency, 50% credibility
 */
export function scoreArticle(article: NewsArticle): ArticleScore {
  const recencyScore = getRecencyScore(article.publishedAt);
  const credibilityScore = getCredibilityScore(article.source);

  // Weighted combination
  const RECENCY_WEIGHT = 0.5;    // 50% weight on how fresh
  const CREDIBILITY_WEIGHT = 0.5; // 50% weight on source quality

  const combinedScore =
    recencyScore * RECENCY_WEIGHT +
    credibilityScore * CREDIBILITY_WEIGHT;

  return {
    article,
    recencyScore,
    credibilityScore,
    combinedScore,
  };
}

/**
 * Sort articles by quality score (highest first)
 */
export function sortByQuality(articles: NewsArticle[]): NewsArticle[] {
  return articles
    .map(scoreArticle)
    .sort((a, b) => b.combinedScore - a.combinedScore)
    .map(scored => scored.article);
}

/**
 * Debug: log scoring info for an article
 */
export function debugScore(article: NewsArticle): string {
  const score = scoreArticle(article);
  return (
    `Article: ${article.title.slice(0, 40)}...\n` +
    `Source: ${article.source} (credibility: ${score.credibilityScore.toFixed(0)}/100)\n` +
    `Published: ${article.publishedAt} (recency: ${score.recencyScore.toFixed(0)}/100)\n` +
    `Final Score: ${score.combinedScore.toFixed(0)}/100`
  );
}
