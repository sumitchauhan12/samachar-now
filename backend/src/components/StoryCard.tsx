import Link from 'next/link';
import { type WebStory, catInfo, timeAgo } from '@/lib/web';

export default function StoryCard({ s }: { s: WebStory }) {
  const c = catInfo(s.category);
  const deep = s.kind === 'deep';
  return (
    <Link href={`/s/${s.id}`} className="card">
      {s.image_url ? <img src={s.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}
      <div className="in">
        <div className="chips">
          <span className="chip" style={{ background: deep ? '#7C2D12' : c.color }}>{deep ? `📖 विस्तार से · ${c.name}` : c.name}</span>
          {!deep && s.source_count >= 2 ? <span className="chip ok">✓ {s.source_count} स्रोत</span> : null}
        </div>
        <h2>{s.title_hindi}</h2>
        <p>{s.summary_hindi}</p>
        <div className="meta"><span className="ai">{deep ? 'AI विश्लेषण' : 'AI सारांश'}</span>स्रोत: {s.source} · {timeAgo(s.published_at ?? s.created_at)}</div>
      </div>
    </Link>
  );
}
