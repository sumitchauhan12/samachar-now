import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import CatNav from '@/components/CatNav';
import StoryCard from '@/components/StoryCard';
import { getStories, WEB_CATEGORIES, catInfo } from '@/lib/web';

export const revalidate = 300;
// Rendered on first request, then cached and refreshed in the background (ISR).
export async function generateStaticParams() { return []; }

type Props = { params: Promise<{ cat: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cat } = await params;
  const c = catInfo(cat);
  return {
    title: `${c.name} की ताज़ा खबरें`,
    description: `${c.name} की ताज़ा हिंदी खबरें 60 शब्दों में, मूल प्रकाशक के लिंक के साथ।`,
    alternates: { canonical: `/c/${cat}` },
  };
}

export default async function CategoryPage({ params }: Props) {
  const { cat } = await params;
  if (!WEB_CATEGORIES.some((c) => c.id === cat) || cat === 'all') notFound();
  const stories = await getStories(cat, 40);
  return (
    <>
      <CatNav active={cat} />
      <main className="wrap">
        {stories.length === 0 ? <p className="small">इस श्रेणी में अभी कोई खबर नहीं है। थोड़ी देर बाद देखें।</p> : null}
        {stories.map((s) => <StoryCard key={s.id} s={s} />)}
      </main>
    </>
  );
}
