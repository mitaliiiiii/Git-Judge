'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

type Star = { login: string; avatar: string; score: number; rank: string };

// 1 cup, 2 shine, 3 shade, 4 base. The colours come from the card, so one drawing makes gold, silver and bronze.
const CUP = ['..2111113..', '11211111311', '1.2111113.1', '1.2111113.1', '11211111311', '...21113...', '....213....', '....213....', '...44444...', '..4444444..'];
const Trophy = () => <svg className="cup" viewBox="0 0 11 10" shapeRendering="crispEdges" aria-hidden>{CUP.flatMap((row, y) => [...row].map((c, x) => c !== '.' && <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" className={`c${c}`} />))}</svg>;

/** The three highest rated profiles so far, in one row. Refreshes itself while the page is open. */
export default function Podium() {
  const [top, setTop] = useState<Star[] | null>(null);
  useEffect(() => {
    const load = () => { if (!document.hidden) fetch('/api/top').then((r) => r.json()).then((d) => setTop(d.top)).catch(() => setTop((t) => t ?? [])); };
    load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
  }, []);
  if (top && top.length < 3) return null; // half a podium looks broken
  return (
    <section className="podium" aria-label="Highest rated so far" aria-busy={!top}>
      <h2>Top rated</h2>
      <ol>{(top ?? [null, null, null]).map((p, i) => (
        <li key={p?.login ?? i}>{p ? (
          <Link href={`/${p.login}`} prefetch={false} aria-label={`Number ${i + 1}: ${p.login}, ${p.score.toFixed(1)} out of 10`}>
            <Trophy /><img src={p.avatar} alt="" width="42" height="42" />
            <span className="name">{p.login}<small>{p.rank}</small></span><b>{p.score.toFixed(1)}</b>
          </Link>) : <span className="ghost" />}</li>
      ))}</ol>
    </section>
  );
}
