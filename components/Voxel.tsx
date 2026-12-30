'use client';
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import type { Handle, Model } from './engine';
import { Art } from './Judge';
import { BOX, ICONS, OWL } from './pixels';

export type Toy = Partial<Handle>;
const flat = (m: Model) => (m === 'owl' ? OWL : m === 'box' ? BOX : ICONS[m]);

/**
 * A 3D toy built from a pixel map. It leans towards the pointer over the nearest `data-host` element (or the whole page).
 * `pad` is spare room around it, as a share of its size, so blocks can fly out without being cut off.
 */
export default function Voxel({ model, className = '', pad = 0.4, follow = 'host', drag = false, ref }: { model: Model; className?: string; pad?: number; follow?: 'page' | 'host'; drag?: boolean; ref?: Ref<Toy> }) {
  const canvas = useRef<HTMLCanvasElement>(null), toy = useRef<Handle>(null), first = useRef(model), pose = useRef<Parameters<Handle['act']>[0]>({});
  // `pose` keeps anything asked for before the 3D code has arrived.
  const [plain, setPlain] = useState(false);
  useEffect(() => {
    let gone = false;
    // The 3D code loads after the page is readable. Without WebGL the flat picture is shown instead.
    import('./engine').then(({ mount }) => { if (gone || !canvas.current) return; toy.current = mount(canvas.current, { model: first.current, pad, follow, drag }); toy.current.act(pose.current); }).catch(() => setPlain(true));
    return () => { gone = true; toy.current?.dispose(); toy.current = null; };
  }, [pad, follow, drag]);
  useEffect(() => { if (first.current !== model) { first.current = model; toy.current?.swap(model); } }, [model]);
  useImperativeHandle(ref, () => ({ hop: () => toy.current?.hop(), burst: (p) => toy.current?.burst(p), slam: () => toy.current?.slam(), act: (a) => { pose.current = { ...pose.current, ...a }; toy.current?.act(a); } }), []);
  return (
    <span className={`voxel ${drag ? 'drag' : ''} ${className}`} aria-hidden>
      {plain ? <Art map={flat(model)} /> : <canvas ref={canvas} style={{ inset: `${-pad * 100}%`, width: `${100 + pad * 200}%`, height: `${100 + pad * 200}%` }} />}
    </span>
  );
}
