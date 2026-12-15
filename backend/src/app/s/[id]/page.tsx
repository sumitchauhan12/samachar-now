import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import CatNav from '@/components/CatNav';
import AppPromo from '@/components/AppPromo';
import { getStory, catInfo, timeAgo, deepSections, SITE_URL, PLAY_URL } from '@/lib/web';

export const revalidate = 600;
// Rendered on first request, then cached and refreshed in the background (ISR).
export async function generateStaticParams() { return []; }

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const s = await getStory(id);
  if (!s) return { title: 'खबर नहीं मिली' };
  return {
    title: s.title_hindi,
    description: s.summary_hindi,
    alternates: { canonical: `/s/${s.id}` },
    openGraph: {
      title: s.title_hindi,
      description: s.summary_hindi,
      url: `${SITE_URL}/s/${s.id}`,
      type: 'article',
      images: s.image_url ? [{ url: s.image_url }] : undefined,
    },
    twitter: { card: s.image_url ? 'summary_large_image' : 'summary', title: s.title_hindi, description: s.summary_hindi },
  };
}

export default async function StoryPage({ params }: Props) {
  const { id } = await params;
  const s = await getStory(id);
  if (!s) notFound();
  const c = catInfo(s.category);
  const deep = s.kind === 'deep';
  const sources = s.sources?.length ? s.sources : [{ source: s.source, url: s.url }];
  const pageUrl = `${SITE_URL}/s/${s.id}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(`*${s.title_hindi}*\n\n${s.summary_hindi}\n\n${pageUrl}`)}`;

  return (
    <>
      <CatNav active={deep ? 'deep' : s.category} />
      <main className="wrap">
        <article className="story">
          {s.image_url ? <img className="hero" src={s.image_url} alt="" referrerPolicy="no-referrer" /> : null}
          <div className="in">
            <div className="chips">
              <span className="chip" style={{ background: deep ? '#7C2D12' : c.color }}>{deep ? `📖 विस्तार से · ${c.name}` : c.name}</span>
              {s.source_count >= 2 ? <span className="chip ok">✓ {s.source_count} प्रकाशकों से पुष्टि</span> : null}
            </div>
            <h1>{s.title_hindi}</h1>
            <div className="meta"><span className="ai">{deep ? 'AI विश्लेषण' : 'AI सारांश'}</span>{timeAgo(s.published_at ?? s.created_at)}</div>
            {deep && s.body_hindi
              ? deepSections(s.body_hindi).map((p, i) => (
                  <section key={i}>{p.heading ? <h3>{p.heading}</h3> : null}<p>{p.text}</p></section>
                ))
              : <p>{s.summary_hindi}</p>}

            <div className="box">
              <strong>{deep ? 'यह विश्लेषण इन रिपोर्टों पर आधारित है' : 'मूल खबर पढ़ें'}</strong>
              <ul>
                {sources.map((r) => (
                  <li key={r.url}><a href={r.url} rel="noopener nofollow" target="_blank">{r.source} →</a></li>
                ))}
              </ul>
              <div className="small">
                {deep ? 'यह लेख AI की मदद से केवल ऊपर दी गई रिपोर्टों से लिखा गया है; हर संख्या मूल रिपोर्ट से मिलाई गई है।'
                  : 'यह सारांश AI की मदद से केवल मूल लेख के आधार पर लिखा गया है। पूरी जानकारी के लिए मूल लेख पढ़ें।'}
              </div>
            </div>

            <a className="btn alt" href={wa}>व्हाट्सएप पर शेयर करें</a>
            <a className="btn" href={PLAY_URL}>ऐप में पढ़ें</a>
          </div>
        </article>
        <p><Link href={deep ? '/c/deep' : `/c/${s.category}`}>← {deep ? 'विस्तार से' : c.name} की और खबरें</Link></p>
        <AppPromo />
      </main>
    </>
  );
}
