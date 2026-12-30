'use client';
import { useEffect, useRef, useState } from 'react';
import { rankFor } from '@/lib/score';
import type { Rating } from '@/lib/types';
import Toggle from './Toggle';

/** Runs a number to its new value on a spring, so it overshoots a little. */
function useSpring(to: number) {
  const [x, setX] = useState(to), s = useRef({ x: to, v: 0 });
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { s.current = { x: to, v: 0 }; setX(to); return; }
    let last = performance.now(), id = requestAnimationFrame(function tick(now) {
      const p = s.current;
      for (let dt = Math.min(0.04, (now - last) / 1000); dt > 0; dt -= 0.008) { const h = Math.min(dt, 0.008); p.v += (170 * (to - p.x) - 13 * p.v) * h; p.x += p.v * h; }
      last = now;
      const done = Math.abs(p.v) < 0.01 && Math.abs(to - p.x) < 0.004;
      if (done) p.x = to;
      setX(p.x);
      if (!done) id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [to]);
  return x;
}

/** Flip on the things you'd fix and see where the score would land. */
export default function Level({ score, fixes }: { score: number; fixes: Rating['fixes'] }) {
  const [on, setOn] = useState<boolean[]>(() => fixes.map(() => false));
  const goal = Math.min(10, score + fixes.reduce((t, f, i) => t + (on[i] ? f.gain : 0), 0));
  const shown = useSpring(goal), rank = rankFor(Math.round(goal * 10) / 10)[0];
  return (
    <section className="band level">
      <div className="goal">
        <h2>What if you fixed it?</h2>
        <p className="lead">Flip a switch to see where your score would land.</p>
        <p className="future" aria-live="polite"><b aria-hidden>{shown.toFixed(1)}</b><span className="sr">{goal.toFixed(1)} out of 10</span><span className="rankup" key={rank}>{rank}</span></p>
        <span className="gauge" aria-hidden><i style={{ transform: `scaleX(${Math.min(1, shown / 10)})` }} /><u style={{ left: `${score * 10}%` }} /></span>
        <p className="fine">You’re at {score.toFixed(1)} now. Gains are estimates.</p>
      </div>
      <ul>{fixes.map((f, i) => {
        const flip = (v: boolean) => setOn((all) => all.map((x, n) => (n === i ? v : x)));
        return <li key={f.text} className={on[i] ? 'on' : ''}><Toggle on={on[i]} onChange={flip} label={f.text} /><p onClick={() => flip(!on[i])}>{f.text}</p><b>+{f.gain.toFixed(1)}</b></li>;
      })}</ul>
    </section>
  );
}
