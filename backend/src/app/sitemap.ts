import type { MetadataRoute } from 'next';
import { getStories, SITE_URL, WEB_CATEGORIES } from '@/lib/web';

export const revalidate = 1800;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const stories = [...(await getStories('all', 100)), ...(await getStories('deep', 20))];
  return [
    { url: `${SITE_URL}/`, changeFrequency: 'hourly', priority: 1 },
    ...WEB_CATEGORIES.filter((c) => c.id !== 'all').map((c) => ({ url: `${SITE_URL}/c/${c.id}`, changeFrequency: 'hourly' as const, priority: 0.8 })),
    { url: `${SITE_URL}/itihas`, changeFrequency: 'daily', priority: 0.7 },
    ...stories.map((s) => ({ url: `${SITE_URL}/s/${s.id}`, lastModified: s.created_at, priority: 0.6 })),
  ];
}
