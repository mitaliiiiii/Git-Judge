'use client';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { Category, Note } from '@/lib/types';
import { Mesh } from './Judge';
import { tilt } from './motion';
import Voxel, { type Toy } from './Voxel';

const Line = ({ n }: { n: Note }) => (n.url ? <a href={n.url} target="_blank" rel="noreferrer">{n.text}</a> : <>{n.text}</>);
const Mark = ({ ok }: { ok: boolean }) => (
  <svg className={ok ? 'mark ok' : 'mark no'} viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={ok ? 'Earned points' : 'Cost points'}>
    <path d={ok ? 'M3 8.5l3.2 3.2L13 4.8' : 'M4 8h8'} />
  </svg>
);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The points stay sealed in the evidence box until someone opens it. Then every card has its own evidence. */
export default function Breakup({ categories }: { categories: Category[] }) {
  const [state, setState] = useState<'shut' | 'shaking' | 'open'>('shut');
  const [gone, setGone] = useState(false); // the box itself, after it has blown apart
  const [exhibit, setExhibit] = useState<number | null>(null);
  const box = useRef<HTMLButtonElement>(null), crate = useRef<Toy>(null), big = useRef<Toy>(null), tiles = useRef<HTMLUListElement>(null), section = useRef<HTMLElement>(null), dialog = useRef<HTMLDialogElement>(null);
  const from = useRef({ x: 0, y: 0, left: 0, top: 0, w: 0 });

  // The box rattles, then bursts into blocks.
  useEffect(() => {
    if (state !== 'shaking') return;
    crate.current?.act?.({ rattle: true, lid: 0.35 });
    const id = setTimeout(() => {
      const b = box.current!.getBoundingClientRect(), s = section.current!.getBoundingClientRect();
      from.current = { x: b.x + b.width / 2 - s.x, y: b.y + b.height * 0.4 - s.y, left: b.x - s.x, top: b.y - s.y, w: b.width };
      crate.current?.act?.({ rattle: false, lid: 4 }); crate.current?.burst?.(2.6);
      setState('open');
    }, calm() ? 0 : 700);
    return () => clearTimeout(id);
  }, [state]);
  useEffect(() => {
    if (state !== 'open') return;
    const id = setTimeout(() => setGone(true), 330);
    return () => clearTimeout(id);
  }, [state]);

  // Every card flies out of where the box was and lands with a bounce.
  useLayoutEffect(() => {
    if (state !== 'open') return;
    const s = section.current!.getBoundingClientRect();
    tiles.current!.querySelector('button')!.focus({ preventScroll: true });
    if (calm()) return;
    [...tiles.current!.children].forEach((el, i) => {
      const t = el.getBoundingClientRect();
      const x = from.current.x - (t.x - s.x + t.width / 2), y = from.current.y - (t.y - s.y + t.height / 2), spin = (i % 2 ? 1 : -1) * (160 + i * 18);
      el.animate([
        { transform: `translate(${x}px,${y}px) rotate(${spin}deg) scale(.08)`, easing: 'cubic-bezier(.15,.75,.3,1)' },
        { transform: `translate(${x * 0.3}px,${y * 0.3 - 150}px) rotate(${spin * 0.2}deg) scale(.8)`, offset: 0.42, easing: 'cubic-bezier(.5,0,.8,.6)' },
        { transform: 'translate(0,0) rotate(0) scale(1.06,.9)', offset: 0.72, easing: 'ease-out' },
        { transform: 'translate(0,-14px) scale(.98,1.03)', offset: 0.85, easing: 'ease-in' },
        { transform: 'none' },
      ], { duration: 950, delay: i * 70, fill: 'backwards' });
    });
  }, [state]);

  useEffect(() => { if (exhibit !== null && !dialog.current!.open) dialog.current!.showModal(); }, [exhibit]);
  const turn = (by: number) => setExhibit((n) => (n! + by + categories.length) % categories.length);
  const c = exhibit === null ? null : categories[exhibit], open = state === 'open';

  return (
    <section className={`band breakup ${state}`} ref={section}>
      <div className="top">
        <div><h2>{open ? 'Here’s every point' : 'The evidence is sealed'}</h2><p className="lead">{open ? 'Open a card to see what earned the points and what cost them.' : 'Seven categories, 100 points. The breakup is in the box.'}</p></div>
        {open && <button className="btn" onClick={() => { setState('shut'); setGone(false); }}>Pack it up</button>}
      </div>
      {!gone && <button className="box" ref={box} data-host inert={open} style={open ? { left: from.current.left, top: from.current.top, width: from.current.w } : undefined}
        onPointerEnter={() => crate.current?.act?.({ lid: 0.5 })} onPointerLeave={() => state === 'shut' && crate.current?.act?.({ lid: 0 })} onClick={() => setState('shaking')} aria-label="Open the box to see the points breakup">
        <Voxel model="box" pad={0.7} ref={crate} />
        <span className="btn primary">{state === 'shut' ? 'Crack it open' : 'Stand back'}</span>
      </button>}
      {open && <ul className="tiles" ref={tiles}>{categories.map((x, i) => (
        <li key={x.id}><button data-host {...tilt} onClick={() => setExhibit(i)}>
          <Voxel model={x.id} />
          <span className="name">{x.label}</span>
          <span className="points"><b>{x.score}</b> of {x.max}</span>
          <span className="gauge" aria-hidden><i style={{ '--to': x.score / x.max, animationDelay: `${600 + i * 70}ms` } as CSSProperties} /></span>
        </button></li>
      ))}</ul>}

      <dialog ref={dialog} onClose={() => setExhibit(null)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} aria-labelledby="exhibit">
        {c && <article>
          <button className="face" onClick={() => big.current?.burst?.(1.2)} aria-label="Knock the model apart"><Mesh /><Voxel model={c.id} drag ref={big} /></button>
          <div className="proof" key={c.id}>
            <p className="points"><b>{c.score}</b> of {c.max}</p>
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
