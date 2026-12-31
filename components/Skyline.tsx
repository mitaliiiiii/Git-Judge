import type { Rating } from '@/lib/types';

/** The last year as a city: one tower per week, one lit window per active day. Phones stack the two halves so the windows stay visible. */
export default function Skyline({ heat }: { heat: Rating['heat'] }) {
  const pad = heat.from ? new Date(heat.from).getUTCDay() : 0;
  const weeks: number[][] = [];
  [...heat.levels].forEach((l, i) => { const w = Math.floor((i + pad) / 7); (weeks[w] ??= []).push(Number(l)); });
  const towers = weeks.map((w) => { const lit = w.filter(Boolean); return { lit, h: lit.length ? 9 + lit.length * 10 : 4 }; });
  const half = Math.ceil(towers.length / 2);
  return (
    <div className="city" role="img" aria-label={`A pixel city of the last year: active in ${towers.filter((t) => t.lit.length).length} of ${towers.length} weeks`}>
      {[0, half].map((start) => {
        const part = towers.slice(start, start + half);
        if (!part.length) return null;
        const H = Math.max(24, ...part.map((t) => t.h + 13)); // 13 leaves room for an antenna and the hover lift
        return (
          <svg key={start} viewBox={`0 0 ${part.length * 6} ${H}`} style={{ flexGrow: part.length }} shapeRendering="crispEdges" aria-hidden>
            {part.map(({ lit, h }, x) => {
              const i = start + x;
              return (
                <g key={i} className={`tower t${i % 3}`}>
                  <rect className="wall" x={x * 6} y={H - h} width="6" height={h} />
                  {lit.length > 4 && i % 4 === 1 && <rect className="wall" x={x * 6 + 2} y={H - h - 5} width="1" height="5" />}
                  {lit.map((l, n) => <rect key={n} className={`w${l}`} x={x * 6 + 1} y={H - h + 5 + n * 10} width="4" height="5" />)}
                </g>
              );
            })}
          </svg>
        );
      })}
    </div>
  );
}
