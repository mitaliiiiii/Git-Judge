import '@fontsource-variable/geist/wght.css';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import Coffee from '@/components/Coffee';

const site = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'Commit & Punishment', template: '%s | Commit & Punishment' },
  description: 'Type a GitHub username and a pixel owl judges it out of 10, with reasons. No login.',
};
export const viewport: Viewport = {
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#1a5cf0' }, { media: '(prefers-color-scheme: dark)', color: '#0a1230' }],
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en"><body>
      <header>
        <Link href="/" className="brand"><img src="/icon.svg" alt="" width="28" height="28" />Commit &amp; Punishment</Link>
        <Link href="/#scoring">How it scores</Link>
      </header>
      {children}
      <footer><p>Uses public GitHub data only. Not affiliated with GitHub.</p><p>Don’t want to be judged? Put <code>no-judge</code> in your GitHub bio.</p><Coffee /></footer>
    </body></html>
  );
}
