// The night sky: pixel stars, a moon and three banks of cloud. Fixed numbers, so the server and browser draw the same thing.
const rand = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const STARS = Array.from({ length: 90 }, (_, i) => ({ x: Math.floor(rand(i + 1) * 320), y: Math.floor(rand(i + 201) ** 1.5 * 125), big: i % 13 === 0, twinkle: i % 4 === 0, delay: rand(i + 401) * 5 }))
  .filter((s) => s.x > 135 || s.y < 30 || s.y > 100); // keeps the headline clear

const MOON = Array.from({ length: 19 }, (_, y) => Array.from({ length: 19 }, (_, x) => {
  const far = (cx: number, cy: number) => Math.hypot(x - cx, y - cy);
  if (far(9, 9) > 9.4 || far(14, 6) < 7.6) return '';
  return far(4, 11) < 1.6 || far(8, 15.5) < 1.3 ? 'crater' : 'light';
}));

/** Height of a cloud bank at each column: the tops of overlapping circles. */
const bank = (seed: number, base: number, size: number) => {
  const puffs = Array.from({ length: 26 }, (_, i) => ({ c: (i + rand(seed + i)) * 12.6, r: size * (0.5 + rand(seed + i + 50) * 0.75) }));
  return Array.from({ length: 160 }, (_, i) => Math.round((base + Math.max(0, ...puffs.map(({ c, r }) => Math.sqrt(Math.max(0, r * r - (i * 2 - c) ** 2)) * 0.8))) / 2) * 2);
};
const BANKS = [bank(3, 26, 21), bank(31, 14, 17), bank(77, 2, 13)];
const H = 56;
const outline = (tops: number[]) => `M0 ${H}` + tops.map((t, i) => `V${H - t}H${i * 2 + 2}`).join('') + `V${H}Z`;

export default function Sky({ horizon }: { horizon: boolean }) {
  return (
    <div className={horizon ? 'night' : 'night calm'}>
      <svg className="stars" viewBox="0 0 320 180" preserveAspectRatio="xMidYMin slice" shapeRendering="crispEdges">
        {STARS.map((s, i) => <g key={i} className={s.twinkle ? 'twinkle' : undefined} style={s.twinkle ? { animationDelay: `-${s.delay.toFixed(2)}s` } : undefined}>
          <rect x={s.x} y={s.y} width="1" height="1" />{s.big && <path d={`M${s.x - 1} ${s.y}h3v1h-3zM${s.x} ${s.y - 1}h1v3h-1z`} />}
        </g>)}
      </svg>
      {horizon && <>
        <svg className="moon-art" viewBox="0 0 19 19" shapeRendering="crispEdges">{MOON.flatMap((row, y) => row.map((c, x) => c && <rect key={`${x}-${y}`} className={c} x={x} y={y} width="1" height="1" />))}</svg>
        <svg className="banks" viewBox={`0 0 320 ${H}`} shapeRendering="crispEdges">{BANKS.map((b, i) => <path key={i} className={`bank${i}`} d={outline(b)} />)}</svg>
      </>}
    </div>
  );
}
