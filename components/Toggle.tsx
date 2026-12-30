'use client';
import { useEffect, useRef, type ReactNode } from 'react';

/** A switch on a real spring: click it, or grab the knob and throw it. The knob stretches with speed. */
export default function Toggle({ on, onChange, label, children }: { on: boolean; onChange: (on: boolean) => void; label: string; children?: ReactNode }) {
  const el = useRef<HTMLButtonElement>(null);
  const m = useRef({ x: on ? 1 : 0, v: 0, to: on ? 1 : 0, frame: 0, last: 0, grab: null as null | { x: number; from: number; moved: boolean }, skip: false });

  const paint = () => {
    const { x, v } = m.current, s = el.current?.style;
    s?.setProperty('--x', x.toFixed(4)); s?.setProperty('--stretch', (1 + Math.min(0.32, Math.abs(v) * 0.022)).toFixed(3));
  };
  const run = () => {
    const s = m.current;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { s.x = s.to; s.v = 0; paint(); return; }
    if (s.frame) return;
    s.last = performance.now();
    const tick = (now: number) => {
      let dt = Math.min(0.04, (now - s.last) / 1000); s.last = now;
      for (; dt > 0; dt -= 0.005) { const h = Math.min(dt, 0.005); s.v += (420 * (s.to - s.x) - 17 * s.v) * h; s.x += s.v * h; }
      const done = Math.abs(s.v) < 0.01 && Math.abs(s.to - s.x) < 0.002;
      if (done) { s.x = s.to; s.v = 0; }
      paint();
      s.frame = done || s.grab ? 0 : requestAnimationFrame(tick);
    };
    s.frame = requestAnimationFrame(tick);
  };
  useEffect(() => { m.current.to = on ? 1 : 0; run(); });
  useEffect(() => { const s = m.current; return () => { cancelAnimationFrame(s.frame); s.frame = 0; }; }, []);

  const travel = () => el.current!.clientWidth - el.current!.clientHeight;
  const drop = () => {
    const s = m.current, g = s.grab;
    if (!g) return;
    s.grab = null;
    if (g.moved) { s.skip = true; const next = s.x + s.v * 0.05 > 0.5; if (next !== on) onChange(next); s.to = next ? 1 : 0; }
    run();
  };
  return (
    <button ref={el} type="button" role="switch" aria-checked={on} aria-label={label} className="toggle"
      onClick={() => { if (m.current.skip) { m.current.skip = false; return; } onChange(!on); }}
      onPointerDown={(e) => { m.current.skip = false; m.current.grab = { x: e.clientX, from: m.current.x, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => {
        const s = m.current, g = s.grab;
        if (!g || (!g.moved && Math.abs(e.clientX - g.x) < 4)) return;
        g.moved = true;
        const x = Math.max(-0.12, Math.min(1.12, g.from + (e.clientX - g.x) / travel()));
        s.v = (x - s.x) * 40; s.x = x; paint();
      }}
      onPointerUp={drop} onPointerCancel={drop}>
      <span className="knob">{children}</span>
    </button>
  );
}
