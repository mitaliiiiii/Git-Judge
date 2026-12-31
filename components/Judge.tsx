'use client';
import { useEffect, useRef, useState } from 'react';
import { CLOUD, rects } from './pixels';
import Voxel, { type Toy } from './Voxel';
import Sky from './Sky';

export function Art({ map, className }: { map: string[]; className?: string }) {
  return <svg className={className} viewBox={`0 0 ${map[0].length} ${map.length}`} shapeRendering="crispEdges" aria-hidden>{rects(map).map((r) => <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height="1" fill={r.fill} />)}</svg>;
}

/** The judge. It watches the pointer, can be dragged round, and bangs the gavel and says its next line when poked. With `heckle` it also moves on by itself, unless someone is pointing at it. */
export function Judge({ lines, heckle = false, thinking = false, slamming = false, onPoke }: { lines: string[]; heckle?: boolean; thinking?: boolean; slamming?: boolean; onPoke?: () => void }) {
  const toy = useRef<Toy>(null);
  const [pokes, setPokes] = useState(0);
  const [held, setHeld] = useState(false);
  const line = lines[pokes % lines.length], [, cry, rest] = (heckle && line.match(/^(.+?[:!]) (.+)$/)) || [];
  // Restarts after a poke, so every line gets its full 3.5 seconds.
  useEffect(() => {
    if (!heckle || held) return;
    const id = setTimeout(() => setPokes((n) => n + 1), 3500);
    return () => clearTimeout(id);
  }, [heckle, held, pokes]);
  useEffect(() => toy.current?.act?.({ raise: thinking }), [thinking]);
  useEffect(() => { if (slamming) toy.current?.slam?.(); }, [slamming]);
  return (
    <button type="button" className="judge" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onClick={() => { setPokes((n) => n + 1); if (onPoke) onPoke(); else toy.current?.slam?.(); toy.current?.hop?.(); if (thinking) setTimeout(() => toy.current?.act?.({ raise: true }), 420); }} aria-label="Poke the judge">
      <span className="says" key={line}>{cry ? <><b>{cry}</b> {rest}</> : line}</span>
      <Voxel model="owl" pad={0} follow="page" drag ref={toy} />
    </button>
  );
}

/** The coloured light behind the glass. Everything outside a stage stays neutral. */
export function Mesh({ clouds = false }: { clouds?: boolean }) {
  return <div className="mesh" aria-hidden><i /><i /><i /><i />{clouds && <><Art map={CLOUD} className="cloud a" /><Art map={CLOUD} className="cloud b" /></>}<Sky horizon={clouds} /></div>;
}
