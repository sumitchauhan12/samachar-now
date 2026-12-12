/**
 * Where news comes from.
 *
 * Rule: only use feeds whose items link to the publisher's own article page,
 * so the summariser can read the real article text (see extract.ts).
 * Google News feeds were dropped: their items carry only a headline and a
 * news.google.com redirect, so every "summary" built from them was the model
 * guessing from a headline. That is not acceptable for a news product.
 *
 * Verified reachable and returning 40 items each (Dec 2026).
 */
export const FEEDS: Record<string, string[]> = {
  india: [
    'https://www.amarujala.com/rss/india-news.xml',
    'https://www.amarujala.com/rss/breaking-news.xml',
    'https://feeds.bbci.co.uk/hindi/rss.xml',
  ],
  world: [
    'https://www.amarujala.com/rss/world.xml',
  ],
  sports: [
    'https://www.amarujala.com/rss/sports.xml',
    'https://www.amarujala.com/rss/cricket.xml',
  ],
  entertainment: [
    'https://www.amarujala.com/rss/entertainment.xml',
    'https://www.amarujala.com/rss/bollywood.xml',
  ],
  tech: [
    'https://www.amarujala.com/rss/technology.xml',
    'https://www.amarujala.com/rss/tech-diary.xml',
  ],
  business: [
    'https://www.amarujala.com/rss/business.xml',
  ],
  health: [
    'https://www.amarujala.com/rss/fitness.xml',
  ],
  uttarakhand: [
    'https://www.amarujala.com/rss/uttarakhand.xml',
  ],
};

export const CATEGORY_IDS = Object.keys(FEEDS);

/** Max new articles kept per category per refresh run. */
export const PER_CATEGORY_PER_RUN = 6;
