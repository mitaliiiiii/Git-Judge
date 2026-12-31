'use client';
import { useEffect, useState } from 'react';

const FEW = 10; // below this a counter looks sad, so it stays empty

/** How many GitHubs have been judged so far. Refreshes itself while the page is open. */
export default function Count() {
  const [total, setTotal] = useState(0);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const load = () => { if (!document.hidden) fetch('/api/count').then((r) => r.json()).then((d) => setTotal((t) => Math.max(t, Number(d.judged) || 0))).catch(() => {}); };
    load();
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (shown === total) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(total); return; }
    const id = setTimeout(() => setShown((n) => n + Math.ceil((total - n) / 6)), 40);
    return () => clearTimeout(id);
  }, [shown, total]);
  // The line keeps its height while loading, so nothing on the page jumps.
  return <p className="tally">{total >= FEW ? <><i aria-hidden /><b>{shown.toLocaleString('en-US')}</b> GitHubs judged so far</> : '\u00a0'}</p>;
}
