'use client';
import { useEffect, useRef, useState } from 'react';
import { CLOUD, rects } from './pixels';
import Voxel, { type Toy } from './Voxel';

export function Art({ map, className }: { map: string[]; className?: string }) {
  return <svg className={className} viewBox={`0 0 ${map[0].length} ${map.length}`} shapeRendering="crispEdges" aria-hidden>{rects(map).map((r) => <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height="1" fill={r.fill} />)}</svg>;
}

/** The judge. It watches the pointer, can be dragged round, and bangs the gavel and says its next line when poked. */
export function Judge({ lines, thinking = false, slamming = false, onPoke }: { lines: string[]; thinking?: boolean; slamming?: boolean; onPoke?: () => void }) {
  const toy = useRef<Toy>(null);
  const [pokes, setPokes] = useState(0);
  const line = lines[pokes % lines.length];
  useEffect(() => toy.current?.act?.({ raise: thinking }), [thinking]);
  useEffect(() => { if (slamming) toy.current?.slam?.(); }, [slamming]);
  return (
    <button type="button" className="judge" onClick={() => { setPokes((n) => n + 1); if (onPoke) onPoke(); else toy.current?.slam?.(); toy.current?.hop?.(); if (thinking) setTimeout(() => toy.current?.act?.({ raise: true }), 420); }} aria-label="Poke the judge">
      <span className="says" key={line}>{line}</span>
      <Voxel model="owl" pad={0} follow="page" drag ref={toy} />
    </button>
  );
}

/** The coloured light behind the glass. Everything outside a stage stays neutral. */
export function Mesh({ clouds = false }: { clouds?: boolean }) {
  return <div className="mesh" aria-hidden><i /><i /><i /><i />{clouds && <><Art map={CLOUD} className="cloud a" /><Art map={CLOUD} className="cloud b" /></>}</div>;
}
