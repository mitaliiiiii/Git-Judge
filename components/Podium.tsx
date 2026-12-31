'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

type Star = { login: string; avatar: string; score: number; rank: string };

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
            <span className="face-pic"><img src={p.avatar} alt="" width="40" height="40" /><i>{i + 1}</i></span>
            <span className="name">{p.login}</span><b>{p.score.toFixed(1)}</b>
          </Link>) : <span className="ghost" />}</li>
      ))}</ol>
    </section>
  );
}
