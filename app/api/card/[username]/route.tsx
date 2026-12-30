import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { savedRating } from '@/lib/rate';
import { cleanUsername } from '@/lib/username';

const COLORS = ['#ff8fcb', '#8fb2ff', '#ffe14d', '#3fe0f0', '#d3bcff', '#d8ff4f', '#ffb066'];

// Only uses a rating that already exists, so link-preview bots can't spend GitHub requests.
export async function GET(_: Request, { params }: { params: Promise<{ username: string }> }) {
  const u = cleanUsername((await params).username);
  if (!u) return new Response('Not found', { status: 404 });
  const [r, font] = await Promise.all([
    savedRating(u),
    readFile(join(process.cwd(), 'assets/PressStart2P.woff')),
  ]);
  const login = r?.login ?? u;
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#0a0612', color: '#ffffff', padding: 56, borderBottom: '40px solid #ff5fae', borderTop: '16px solid #7b5cff' }}>
      <div style={{ display: 'flex', fontSize: Math.min(44, 1000 / (login.length + 1)) }}>@{login}</div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <span style={{ fontSize: r?.score != null ? 150 : 72, color: '#ffe14d' }}>{r?.score != null ? r.score.toFixed(1) : r ? 'No score' : 'On trial'}</span>
            {r?.score != null && <span style={{ fontSize: 40, marginBottom: 14 }}>/10</span>}
          </div>
          <div style={{ display: 'flex', marginTop: 24, padding: '16px 20px', fontSize: 30, background: '#c4146f' }}>{r?.rank ?? 'Awaiting verdict'}</div>
        </div>
        {r && <div style={{ display: 'flex', flexDirection: 'column' }}>
          {r.categories.map((c, n) => (
            <div key={c.id} style={{ display: 'flex', flexDirection: 'column', marginBottom: 12 }}>
              <span style={{ fontSize: 15, marginBottom: 6 }}>{c.label}</span>
              <div style={{ display: 'flex' }}>{Array.from({ length: 10 }, (_, i) => <div key={i} style={{ width: 26, height: 18, marginRight: 4, background: i < Math.round((c.score / c.max) * 10) ? COLORS[n] : '#33244f' }} />)}</div>
            </div>
          ))}
        </div>}
      </div>
      <div style={{ display: 'flex', fontSize: 22 }}>Commit &amp; Punishment</div>
    </div>,
    { width: 1200, height: 630, fonts: [{ name: 'Press Start 2P', data: font, style: 'normal', weight: 400 }], headers: { 'cache-control': r ? 'public, max-age=300, s-maxage=86400, stale-while-revalidate=604800' : 'no-store' } },
  );
}
