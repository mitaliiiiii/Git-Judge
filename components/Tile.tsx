import { Art } from './Judge';
import { ICONS } from './pixels';

/** The face of a category card: picture, points, name and ten blocks. */
export default function Tile({ id, label, points, of, filled }: { id: string; label: string; points: number; of?: number; filled: number }) {
  return (
    <>
      <Art map={ICONS[id]} className="icon" />
      <span className="points"><b>{points}</b> {of ? `of ${of}` : 'points'}</span>
      <span className="name">{label}</span>
      <span className="blocks" aria-hidden>{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < filled ? 'on' : ''} style={{ animationDelay: `${i * 45}ms` }} />)}</span>
    </>
  );
}
