import type { Rating } from '@/lib/types';

/** The last year as a city: one tower per week, one lit window per active day. */
export default function Skyline({ heat }: { heat: Rating['heat'] }) {
  const pad = heat.from ? new Date(heat.from).getUTCDay() : 0;
  const weeks: number[][] = [];
  [...heat.levels].forEach((l, i) => { const w = Math.floor((i + pad) / 7); (weeks[w] ??= []).push(Number(l)); });
  const active = weeks.filter((w) => w.some(Boolean)).length;
  const H = 92;
  return (
    <svg className="city" viewBox={`0 0 ${weeks.length * 6} ${H}`} shapeRendering="crispEdges" role="img" aria-label={`A pixel city of the last year: active in ${active} of ${weeks.length} weeks`}>
      {weeks.map((w, i) => {
        const lit = w.filter(Boolean), h = lit.length ? 9 + lit.length * 10 : 4;
        return (
          <g key={i} className={`tower t${i % 3}`}>
            <rect className="wall" x={i * 6} y={H - h} width="6" height={h} />
            {lit.length > 4 && i % 4 === 1 && <rect className="wall" x={i * 6 + 2} y={H - h - 5} width="1" height="5" />}
            {lit.map((l, n) => <rect key={n} className={`w${l}`} x={i * 6 + 1} y={H - h + 5 + n * 10} width="4" height="5" />)}
          </g>
        );
      })}
    </svg>
  );
}
