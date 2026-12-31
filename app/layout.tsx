import '@fontsource-variable/geist/wght.css';
import './globals.css';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import Coffee from '@/components/Coffee';
import Theme from '@/components/Theme';

const site = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'Git-Judge', template: '%s | Git-Judge' },
  description: 'Type a GitHub username and a pixel owl judges it out of 10, with reasons. No login.',
};
export const viewport: Viewport = {
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f3f4f6' }, { media: '(prefers-color-scheme: dark)', color: '#150c2b' }],
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning><body>
      {/* Sets a saved day or night choice before anything is drawn. */}
      <script dangerouslySetInnerHTML={{ __html: "try{const t=localStorage.theme;if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch{}" }} />
      <header>
        <Link href="/" className="brand"><img src="/icon.svg" alt="" width="28" height="28" />Git-Judge</Link>
        <nav><Link href="/#scoring">How it scores</Link><Theme /></nav>
      </header>
      {children}
      <footer><Link href="/#scoring">How it scores</Link><p>Uses public GitHub data only. Not affiliated with GitHub.</p><p>Don’t want to be judged? Put <code>no-judge</code> in your GitHub bio.</p><Coffee /></footer>
      <Analytics />
      <SpeedInsights />
    </body></html>
  );
}
