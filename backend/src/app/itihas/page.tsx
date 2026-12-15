import type { Metadata } from 'next';
import CatNav from '@/components/CatNav';
import { initSchema } from '@/lib/db';
import { getHistoryDay, ensureHistoryDay, istDayKey } from '@/lib/history';

export const revalidate = 1800;
export const maxDuration = 60;

export const metadata: Metadata = {
  title: 'आज का इतिहास — इतिहास में आज के दिन क्या हुआ',
  description: 'इतिहास में आज के दिन की प्रमुख घटनाएँ हिंदी में, भारत से जुड़ी घटनाएँ पहले।',
  alternates: { canonical: '/itihas' },
};

export default async function HistoryPage() {
  const day = istDayKey();
  if (!process.env.DATABASE_URL) return <main className="wrap" />;
  await initSchema();
  let items = await getHistoryDay(day);
  if (!items) { await ensureHistoryDay(day).catch(() => ''); items = await getHistoryDay(day); }
  const date = new Date().toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
  return (
    <>
      <CatNav active="history" />
      <main className="wrap">
        <h1 style={{ color: '#5B21B6', fontSize: 26, margin: '6px 0' }}>📜 आज का इतिहास</h1>
        <p className="small">{date} को इतिहास में क्या हुआ था</p>
        {!items?.length ? <p className="small">आज का इतिहास अभी तैयार हो रहा है। थोड़ी देर बाद देखें।</p> : null}
        {(items ?? []).map((it, i) => (
          <div className="hist" key={i}>
            <div className="year">{it.year}</div>
            {it.wikiUrl ? (
              <a className="t" href={it.wikiUrl} rel="noopener" target="_blank" style={{ color: 'inherit', textDecoration: 'none' }}>
                {it.imageUrl ? <img src={it.imageUrl} alt="" loading="lazy" style={{ width: '100%', maxHeight: 220, objectFit: 'cover', borderRadius: 10, marginBottom: 8 }} /> : null}
                {it.textHindi}
                <div className="small" style={{ color: 'var(--accent)' }}>विकिपीडिया पर और जानें →</div>
              </a>
            ) : <div className="t">{it.textHindi}</div>}
          </div>
        ))}
        <p className="small">स्रोत: विकिपीडिया (CC BY-SA 4.0)। अनुवाद AI की मदद से; हर संख्या मूल लेख से मिलाई गई है।</p>
      </main>
    </>
  );
}
