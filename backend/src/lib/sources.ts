/**
 * Where news comes from.
 *
 * Rule: only use feeds whose items link to the publisher's own article page,
 * so the summariser can read the real article text (see extract.ts).
 * Google News feeds were dropped: their items carry only a headline and a
 * news.google.com redirect, so every "summary" built from them was the model
 * guessing from a headline. That is not acceptable for a news product.
 *
 * Every feed below was probed (Dec 2026, scripts/probe-feeds.mts): it returns
 * fresh items and the article pages give full text. Tried and dropped: Jagran,
 * Navbharat Times (404), Live Hindustan (503), NDTV India, PIB (403 to bots),
 * News18 Hindi (no dates), DW Hindi (empty), BBC Hindi section feeds (all
 * identical to the main feed).
 */

export const CATEGORY_IDS = [
  'india', 'world', 'sports', 'entertainment', 'tech', 'business', 'health', 'uttarakhand',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

/** A feed is either fixed to one category, or "auto": category taken from the article URL path. */
export interface Feed {
  url: string;
  category: CategoryId | 'auto';
}

const AMU = 'https://www.amarujala.com/rss';
const ABP = 'https://www.abplive.com';
const TV9 = 'https://www.tv9hindi.com';

export const FEEDS: Feed[] = [
  // India
  { url: `${AMU}/india-news.xml`, category: 'india' },
  { url: `${AMU}/breaking-news.xml`, category: 'india' },
  { url: 'https://feeds.bbci.co.uk/hindi/rss.xml', category: 'auto' },
  { url: `${ABP}/news/india/feed`, category: 'india' },
  { url: `${TV9}/india/feed`, category: 'india' },
  { url: 'https://www.aajtak.in/rssfeeds/?id=home', category: 'auto' },
  // World
  { url: `${AMU}/world.xml`, category: 'world' },
  { url: `${ABP}/news/world/feed`, category: 'world' },
  { url: `${TV9}/world/feed`, category: 'world' },
  // Sports
  { url: `${AMU}/sports.xml`, category: 'sports' },
  { url: `${AMU}/cricket.xml`, category: 'sports' },
  { url: `${ABP}/sports/feed`, category: 'sports' },
  { url: `${TV9}/sports/feed`, category: 'sports' },
  // Entertainment
  { url: `${AMU}/entertainment.xml`, category: 'entertainment' },
  { url: `${AMU}/bollywood.xml`, category: 'entertainment' },
  { url: `${ABP}/entertainment/feed`, category: 'entertainment' },
  { url: `${TV9}/entertainment/feed`, category: 'entertainment' },
  // Tech
  { url: `${AMU}/technology.xml`, category: 'tech' },
  { url: `${AMU}/tech-diary.xml`, category: 'tech' },
  { url: `${ABP}/technology/feed`, category: 'tech' },
  { url: `${TV9}/technology/feed`, category: 'tech' },
  // Business
  { url: `${AMU}/business.xml`, category: 'business' },
  { url: `${ABP}/business/feed`, category: 'business' },
  { url: `${TV9}/business/feed`, category: 'business' },
  // Health
  { url: `${AMU}/fitness.xml`, category: 'health' },
  { url: `${ABP}/lifestyle/health/feed`, category: 'health' },
  { url: `${TV9}/health/feed`, category: 'health' },
  // Uttarakhand
  { url: `${AMU}/uttarakhand.xml`, category: 'uttarakhand' },
  { url: `${TV9}/state/uttarakhand/feed`, category: 'uttarakhand' },
];

/**
 * Category for items from "auto" feeds, from the first matching URL path segment.
 * Unmatched paths (religion, trending, elections, bihar, …) are skipped.
 */
const PATH_CATEGORY: Array<[RegExp, CategoryId]> = [
  [/\/uttarakhand\//i, 'uttarakhand'],
  [/^\/(india|national|defence-news)\//i, 'india'],
  [/^\/hindi\/articles\//i, 'india'], // BBC Hindi article URLs carry no section
  [/^\/(world|international)\//i, 'world'],
  [/^\/(sports?|cricket)\//i, 'sports'],
  [/^\/(entertainment|bollywood|television|movies)\//i, 'entertainment'],
  [/^\/(technology|tech|science)\//i, 'tech'],
  [/^\/(business|economy|utility\/money)\//i, 'business'],
  [/^\/(health|lifestyle\/health)\//i, 'health'],
];

export function categoryFromUrl(url: string): CategoryId | null {
  let path: string;
  try { path = new URL(url).pathname; } catch { return null; }
  for (const [re, cat] of PATH_CATEGORY) if (re.test(path)) return cat;
  return null;
}

/**
 * Which outlet's copy we summarise when several report the same story.
 * Lower = preferred (fuller, more neutral copy first).
 */
export const SOURCE_PRIORITY: Record<string, number> = {
  'BBC हिंदी': 0, 'अमर उजाला': 1, 'ABP न्यूज़': 2, 'आज तक': 3, 'TV9 भारतवर्ष': 4,
};

/** Max new summaries per category per refresh run (Groq free tier is the limit). */
export const PER_CATEGORY_PER_RUN = 4;
