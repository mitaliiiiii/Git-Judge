'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Category, Note } from '@/lib/types';
import { Art } from './Judge';
import { BOX, ICONS, LID } from './pixels';
import Tile from './Tile';

const Line = ({ n }: { n: Note }) => (n.url ? <a href={n.url} target="_blank" rel="noreferrer">{n.text}</a> : <>{n.text}</>);
const Mark = ({ ok }: { ok: boolean }) => (
  <svg className={ok ? 'mark ok' : 'mark no'} viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={ok ? 'Earned points' : 'Cost points'}>
    <path d={ok ? 'M3 8.5l3.2 3.2L13 4.8' : 'M4 8h8'} />
  </svg>
);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const CONFETTI = ['#ffd53d', '#ff8a3d', '#1a5cf0', '#ffffff', '#ff6b7d', '#35c987'];

/** The points stay sealed in the evidence box until someone opens it. Then every card has its own evidence. */
export default function Breakup({ categories }: { categories: Category[] }) {
  const [state, setState] = useState<'shut' | 'shaking' | 'open'>('shut');
  const [exhibit, setExhibit] = useState<number | null>(null);
  const box = useRef<HTMLButtonElement>(null), tiles = useRef<HTMLUListElement>(null), section = useRef<HTMLElement>(null), dialog = useRef<HTMLDialogElement>(null);
  const from = useRef({ x: 0, y: 0 });

  // The box rattles first, then bursts.
  useEffect(() => {
    if (state !== 'shaking') return;
    const id = setTimeout(() => {
      const b = box.current!.getBoundingClientRect(), s = section.current!.getBoundingClientRect();
      from.current = { x: b.x + b.width / 2 - s.x, y: b.y + b.height / 2 - s.y };
      setState('open');
    }, calm() ? 0 : 620);
    return () => clearTimeout(id);
  }, [state]);

  // Every card flies out of where the box was, spinning, and lands with a bounce.
  useLayoutEffect(() => {
    if (state !== 'open') return;
    const s = section.current!.getBoundingClientRect();
    tiles.current!.querySelector('button')!.focus({ preventScroll: true });
    if (calm()) return;
    [...tiles.current!.children].forEach((el, i) => {
      const t = el.getBoundingClientRect();
      const x = from.current.x - (t.x - s.x + t.width / 2), y = from.current.y - (t.y - s.y + t.height / 2), spin = (i % 2 ? 1 : -1) * (200 + i * 22);
      el.animate([
        { transform: `translate(${x}px,${y}px) rotate(${spin}deg) scale(.08)`, easing: 'cubic-bezier(.15,.75,.3,1)' },
        { transform: `translate(${x * 0.3}px,${y * 0.3 - 170}px) rotate(${spin * 0.25}deg) scale(.8)`, offset: 0.42, easing: 'cubic-bezier(.5,0,.8,.6)' },
        { transform: 'translate(0,0) rotate(0) scale(1.1,.86)', offset: 0.72, easing: 'ease-out' },
        { transform: 'translate(0,-16px) scale(.97,1.05)', offset: 0.85, easing: 'ease-in' },
        { transform: 'none' },
      ], { duration: 950, delay: i * 75, fill: 'backwards' });
    });
  }, [state]);

  useEffect(() => { if (exhibit !== null && !dialog.current!.open) dialog.current!.showModal(); }, [exhibit]);
  const turn = (by: number) => setExhibit((n) => (n! + by + categories.length) % categories.length);
  const c = exhibit === null ? null : categories[exhibit];

  return (
    <section className={`band breakup ${state}`} ref={section}>
      {state !== 'open' ? <>
        <h2>The evidence is sealed</h2>
        <button className="box" ref={box} onClick={() => setState('shaking')} aria-label="Open the box to see the points breakup">
          <span className="rattle"><Art map={LID} className="lid" /><Art map={BOX} className="crate" /></span>
          <span className="btn primary">{state === 'shut' ? 'Crack it open' : 'Here it comes'}</span>
        </button>
      </> : <>
        <div className="top"><div><h2>Here’s every point</h2><p className="lead">Tap a card to see its evidence.</p></div><button className="btn" onClick={() => setState('shut')}>Pack it up</button></div>
        <ul className="tiles" ref={tiles}>{categories.map((x, i) => (
          <li key={x.id} className={x.id}><button onClick={() => setExhibit(i)}><Tile id={x.id} label={x.label} points={x.score} of={x.max} filled={Math.round((x.score / x.max) * 10)} /></button></li>
        ))}</ul>
        <div className="burst" aria-hidden style={{ left: from.current.x, top: from.current.y }}>
          <Art map={LID} className="lid" />
          {Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, r = 150 + ((i * 67) % 330); return <i key={i} style={{ '--x': `${Math.cos(a) * r}px`, '--y': `${Math.sin(a) * r - 120}px`, background: CONFETTI[i % 6], animationDelay: `${(i % 5) * 25}ms` } as React.CSSProperties} />; })}
        </div>
      </>}

      <dialog ref={dialog} onClose={() => setExhibit(null)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} aria-labelledby="exhibit">
        {c && <article key={c.id}>
          <div className={`face ${c.id}`}><Art map={ICONS[c.id]} className="icon" /><span className="points"><b>{c.score}</b> of {c.max}</span></div>
          <div className="proof">
            <h2 id="exhibit">{c.label}</h2>
            {c.estimate && <p className="fine">An estimate from file names and a few sampled files.</p>}
            <ul className="notes">
              {c.good.map((t) => <li key={t.text}><Mark ok /><span><Line n={t} /></span></li>)}
              {c.bad.map((t) => <li key={t.text}><Mark ok={false} /><span><Line n={t} /></span></li>)}
            </ul>
            <div className="actions"><button className="btn" onClick={() => turn(-1)}>Back</button><button className="btn" onClick={() => turn(1)}>Next</button><button className="btn primary" onClick={() => dialog.current!.close()}>Done</button></div>
          </div>
        </article>}
      </dialog>
    </section>
  );
}
