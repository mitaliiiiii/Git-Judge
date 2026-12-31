import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { CLOUD, OWL, pixelImage } from '@/components/pixels';
import { verdictFor } from '@/components/verdict';
import { savedRating } from '@/lib/rate';
import { cleanUsername } from '@/lib/username';

const owl = pixelImage(OWL), cloud = pixelImage(CLOUD);
const INK = '#1f1038', ACCENT = '#8a35a0', TONE = { green: '#15803d', red: '#b91c1c', ink: INK };
const font = (weight: 500 | 700) => readFile(join(process.cwd(), `assets/Geist-${weight}.ttf`)).then((data) => ({ name: 'Geist', data, weight, style: 'normal' as const }));

// Only uses a rating that already exists, so link-preview bots can't spend GitHub requests.
export async function GET(_: Request, { params }: { params: Promise<{ username: string }> }) {
  const u = cleanUsername((await params).username);
  if (!u) return new Response('Not found', { status: 404 });
  const [r, ...fonts] = await Promise.all([savedRating(u), font(500), font(700)]);
  const login = r?.login ?? u;
  const scored = r?.score != null;
  const stamp = r && verdictFor(r.score), color = TONE[stamp?.tone ?? 'ink'];
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', fontFamily: 'Geist', fontWeight: 500, color: INK, backgroundImage: 'linear-gradient(180deg, #1c1045 0%, #55297c 45%, #b9558a 78%, #f6a88c 100%)' }}>
      <img src={cloud} width={300} height={90} style={{ position: 'absolute', left: -130, top: 196 }} />
      <img src={cloud} width={150} height={45} style={{ position: 'absolute', left: 345, top: 128 }} />
      <div style={{ position: 'absolute', left: 56, top: 48, display: 'flex', color: '#fff', fontWeight: 700, fontSize: 30, letterSpacing: -0.6 }}>Git-Judge</div>
      <img src={owl} width={408} height={374} style={{ position: 'absolute', left: 60, bottom: 0 }} />

      <div style={{ position: 'absolute', right: 44, top: 44, bottom: 44, width: 636, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '36px 42px', borderRadius: 40, background: 'rgba(255,255,255,0.94)', border: '2px solid #fff' }}>
        <div style={{ display: 'flex', fontWeight: 700, letterSpacing: -1, fontSize: Math.min(40, 900 / login.length) }}>{login}</div>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {scored && <div style={{ display: 'flex', alignItems: 'flex-end', marginRight: 30 }}>
            <span style={{ fontSize: 168, fontWeight: 700, letterSpacing: -8, lineHeight: 0.85 }}>{r.score!.toFixed(1)}</span>
            <span style={{ fontSize: 32, marginLeft: 16, color: '#6d5b85' }}>/10</span>
          </div>}
          <span style={{ flex: 1, fontSize: scored ? 42 : 68, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1.05, color: ACCENT }}>{r?.rank ?? 'Awaiting verdict'}</span>
        </div>
        {r ? <div style={{ display: 'flex', flexDirection: 'column' }}>
          {r.categories.map((c) => (
            <div key={c.id} style={{ display: 'flex', alignItems: 'center', height: 34, fontSize: 21 }}>
              <span style={{ width: 236 }}>{c.label}</span>
              <div style={{ display: 'flex', flex: 1, height: 13, borderRadius: 9, background: '#eadff2' }}><div style={{ width: `${Math.max(3, (c.score / c.max) * 100)}%`, borderRadius: 9, background: ACCENT }} /></div>
            </div>
          ))}
        </div> : <span style={{ fontSize: 28 }}>Open the link to hear the case.</span>}
      </div>

      {/* Same stamp as the page, on a white label so it reads over the owl's robe. */}
      {stamp && <div style={{ position: 'absolute', left: 92, width: 420, bottom: stamp.lines.length > 1 ? 21 : 34, display: 'flex', justifyContent: 'center' }}>
        <div style={{ display: 'flex', padding: 7, borderRadius: 18, background: '#fff', transform: 'rotate(-8deg)', boxShadow: '0 10px 26px rgba(13,20,38,0.35)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '12px 24px', borderRadius: 12, border: `6px solid ${color}`, color, fontWeight: 700, fontSize: stamp.lines.length > 1 ? 40 : 50, lineHeight: 1.05, letterSpacing: 1 }}>{stamp.lines.map((l) => <span key={l}>{l}</span>)}</div>
        </div>
      </div>}
    </div>,
    { width: 1200, height: 630, fonts, headers: { 'cache-control': r ? 'public, max-age=300, s-maxage=86400, stale-while-revalidate=604800' : 'no-store' } },
  );
}
