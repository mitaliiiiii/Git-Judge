'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

type Star = { login: string; avatar: string; score: number; rank: string };

let last: Star[] | null = null; // kept while people move between pages, so the row never blinks

/** The three highest rated profiles so far, in one row. Refreshes itself while the page is open. `slim` is for pages where the score comes first. */
export default function Podium({ slim = false }: { slim?: boolean }) {
  const [top, setTop] = useState<Star[] | null>(last);
  useEffect(() => {
    const load = () => { if (!document.hidden) fetch('/api/top').then((r) => r.json()).then((d) => setTop(last = d.top)).catch(() => setTop((t) => t ?? [])); };
    load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
  }, []);
  if (top && top.length < 3) return null; // half a podium looks broken
  return (
    <section className={slim ? 'podium slim' : 'podium'} aria-label="Highest rated so far" aria-busy={!top}>
      <h2>Top rated</h2>
      <ol>{(top ?? [null, null, null]).map((p, i) => (
        <li key={p?.login ?? i}>{p ? (
          <div className="star">
            <Link className="open" href={`/${p.login}`} prefetch={false} aria-label={`Number ${i + 1}: ${p.login}, ${p.score.toFixed(1)} out of 10. Open the report`} />
            <img src={p.avatar} alt="" width="42" height="42" />
            <span className="name"><a href={`https://github.com/${p.login}`} target="_blank" rel="noreferrer" title={`${p.login} on GitHub`}>@{p.login}</a><small>{p.rank}</small></span>
            <b>{p.score.toFixed(1)}</b>
          </div>) : <span className="ghost" />}</li>
      ))}</ol>
    </section>
  );
}
