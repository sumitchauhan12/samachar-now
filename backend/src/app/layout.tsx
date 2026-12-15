import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import './globals.css';
import { SITE_URL, PLAY_URL } from '@/lib/web';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'समाचारग्राम — 60 शब्दों में हिंदी खबरें', template: '%s | समाचारग्राम' },
  description: 'ताज़ा हिंदी खबरें 60 शब्दों में। हर खबर के साथ मूल प्रकाशक, कई प्रकाशकों से पुष्टि, विस्तार से विश्लेषण और आज का इतिहास।',
  applicationName: 'समाचारग्राम',
  openGraph: { siteName: 'समाचारग्राम', locale: 'hi_IN', type: 'website' },
  other: { 'google-play-app': 'app-id=com.samachar.now' },
};

export const viewport: Viewport = { themeColor: '#F7F2E8', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi">
      <body>
        <header className="site">
          <div className="wrap bar">
            <Link href="/" className="logo">समाचारग्राम</Link>
            <a className="get-app" href={PLAY_URL}>📲 ऐप पाएँ</a>
          </div>
        </header>
        {children}
        <footer>
          <div className="wrap small">
            <p>समाचारग्राम हिंदी में छोटी, भरोसेमंद खबरें देता है। सारांश AI की मदद से केवल मूल लेख के आधार पर लिखे जाते हैं और हर खबर के साथ मूल प्रकाशक का लिंक होता है।
            समाचार लेखों का अधिकार उनके प्रकाशकों के पास है।</p>
            <p>
              <Link href="/itihas">आज का इतिहास</Link> · <a href="https://sumitchauhan12.github.io/samachar-now/privacy/">गोपनीयता नीति</a> ·{' '}
              <a href={PLAY_URL}>Android ऐप</a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
