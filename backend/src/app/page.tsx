import CatNav from '@/components/CatNav';
import StoryCard from '@/components/StoryCard';
import AppPromo from '@/components/AppPromo';
import { getStories } from '@/lib/web';

export const revalidate = 300;

export default async function Home() {
  const [stories, deep] = await Promise.all([getStories('all', 40), getStories('deep', 2)]);
  return (
    <>
      <CatNav active="all" />
      <main className="wrap">
        <AppPromo />
        {deep.map((s) => <StoryCard key={s.id} s={s} />)}
        {stories.map((s) => <StoryCard key={s.id} s={s} />)}
      </main>
    </>
  );
}
