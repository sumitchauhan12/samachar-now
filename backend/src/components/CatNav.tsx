import Link from 'next/link';
import { WEB_CATEGORIES } from '@/lib/web';

export default function CatNav({ active }: { active: string }) {
  return (
    <div className="wrap">
      <nav className="cats" aria-label="श्रेणियाँ">
        {WEB_CATEGORIES.map((c) => (
          <Link key={c.id} href={c.id === 'all' ? '/' : `/c/${c.id}`}
            className={active === c.id ? 'on' : ''} style={active === c.id ? { background: c.color, borderColor: c.color } : undefined}>
            {c.name}
          </Link>
        ))}
        <Link href="/itihas" className={active === 'history' ? 'on' : ''}
          style={active === 'history' ? { background: '#5B21B6', borderColor: '#5B21B6' } : undefined}>आज का इतिहास</Link>
      </nav>
    </div>
  );
}
