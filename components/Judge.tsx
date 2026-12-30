'use client';
import { useEffect, useRef, useState } from 'react';
import { CLOUD, GAVEL_DOWN, GAVEL_UP, OWL, rects } from './pixels';

export function Pixels({ map }: { map: string[] }) {
  return <>{rects(map).map((r) => <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height="1" fill={r.fill} />)}</>;
}
export function Art({ map, className }: { map: string[]; className?: string }) {
  return <svg className={className} viewBox={`0 0 ${map[0].length} ${map.length}`} shapeRendering="crispEdges" aria-hidden><Pixels map={map} /></svg>;
}

export type Mood = 'idle' | 'think' | 'happy' | 'meh';
const EYES = OWL.map((row) => row.replaceAll('K', 'E')); // the pupils are drawn on top, so they can move

/** The owl on the bench. It watches the pointer, and bangs the gavel and says the next line when poked. */
export function Judge({ mood = 'idle', slamming = false, lines, onPoke }: { mood?: Mood; slamming?: boolean; lines: string[]; onPoke?: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [pokes, setPokes] = useState(0);
  const [look, setLook] = useState([0, 0]);
  useEffect(() => {
    const follow = (e: PointerEvent) => {
      const box = ref.current?.getBoundingClientRect();
      if (!box) return;
      const side = (n: number, dead: number) => (Math.abs(n) < dead ? 0 : Math.sign(n));
      const x = side(e.clientX - box.x - box.width / 2, box.width * 0.2), y = side(e.clientY - box.y - box.height * 0.42, box.height * 0.2);
      setLook((was) => (was[0] === x && was[1] === y ? was : [x, y]));
    };
    addEventListener('pointermove', follow, { passive: true });
    return () => removeEventListener('pointermove', follow);
  }, []);
  return (
    <button ref={ref} type="button" className={`judge ${mood} ${slamming ? 'slamming' : ''}`} onClick={() => { setPokes((n) => n + 1); onPoke?.(); }} aria-label="Poke the judge">
      <span className="says" key={lines[pokes % lines.length]}>{lines[pokes % lines.length]}</span>
      <svg viewBox="-11 -1 46 23" shapeRendering="crispEdges" aria-hidden>
        <g key={pokes} className={pokes ? 'owl poked' : 'owl'}>
          <Pixels map={EYES} />
          <g className="pupils" fill="#10182e" style={{ transform: `translate(${look[0]}px,${look[1]}px)` }}><rect x="7" y="9" width="2" height="2" /><rect x="15" y="9" width="2" height="2" /></g>
          <g className="blink" fill="#ff8a3d"><rect x="5" y="7" width="6" height="5" /><rect x="13" y="7" width="6" height="5" /></g>
          {mood === 'meh' && <g fill="#10182e"><rect x="5" y="6" width="6" height="1" /><rect x="13" y="6" width="6" height="1" /></g>}
        </g>
        <g key={`g${pokes}`} className={pokes ? 'gavel hit' : 'gavel'} transform="translate(0 12) scale(-.72 .72)">
          <g className="gavel-down"><Pixels map={GAVEL_DOWN} /></g>
          <g className="gavel-up" transform="translate(1 -8)"><Pixels map={GAVEL_UP} /></g>
        </g>
      </svg>
    </button>
  );
}

/** Sky, clouds and (at night) stars. */
export function Sky() {
  return (
    <div className="sky" aria-hidden>
      <Stars />
      {['one', 'two', 'three', 'four'].map((c) => <Art key={c} map={CLOUD} className={`cloud ${c}`} />)}
    </div>
  );
}
export function Stars() {
  return (
    <svg className="stars" width="100%" height="100%" aria-hidden>
      {Array.from({ length: 34 }, (_, i) => <rect key={i} x={`${(i * 61.8 + 3) % 100}%`} y={`${(i * i * 7.7 + 2) % 26}%`} width={i % 5 ? 2 : 4} height={i % 5 ? 2 : 4} />)}
    </svg>
  );
}
