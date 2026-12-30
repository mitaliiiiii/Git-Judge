// The whole scene is drawn from small pixel maps, so there are no image files.
const PAL: Record<string, string> = {
  W: '#ffd0ea', w: '#ff8fcb', B: '#38c6e0', b: '#1c86b8', K: '#1b0b45', E: '#ffffff', Y: '#ffe14d', y: '#ff9b3d',
  R: '#3b1a99', r: '#6a43dd', C: '#ffffff', M: '#ff5fae', m: '#b3207a', L: '#ffb0db',
};
// Left half of the owl; the right half is mirrored.
const OWL = [
  '........WWWW', '......WWWWWW', '....WWWwWWWw', '...WWwWWWwWW', '..WWWWwWWWWW', '..WwWBBBBBBB', '.WWWBBBBBBBB', '.WwWBEEEEEBB',
  '.WWWBEEEEEEB', '.WwBBEEKKEEB', '.WWWBEEKKEEY', '.WwWBBEEEEBY', '.WWWBBBBBBBy', '..WWbBBBBBBB', '...RRbbbbCCC', '..RRRRRRCCCC',
  '.RRRRRRRRCCC', 'RRRRrRRRRRCC', 'RRRRrRRRRRRC', 'RRRRrRRRRRRR', 'RRRRrRRRRRRR', 'RRRRrRRRRRRR',
];
function Pixels({ map, mirror }: { map: string[]; mirror?: boolean }) {
  const out: React.ReactNode[] = [];
  map.forEach((half, y) => {
    const row = mirror ? half + [...half].reverse().join('') : half;
    for (let x = 0; x < row.length; ) {
      let n = 1;
      while (row[x + n] === row[x]) n++;
      if (row[x] !== '.') out.push(<rect key={`${x}-${y}`} x={x} y={y} width={n} height={1} fill={PAL[row[x]]} />);
      x += n;
    }
  });
  return <>{out}</>;
}
const GAVEL_DOWN = ['.MMMMMM......', 'YMLLLLMY.....', 'YMLLLLMY.....', '.MMMMMMbbbbbb', '.MMMMMMmmmmmm', 'YMMMMMMY.....', 'YmmmmmmY.....', '.mmmmmm......'];
const GAVEL_UP = ['....YY.......', '...MMMMY.....', '..MLLLMMY....', '.MLLLMMmm....', 'YMLLMMmmbb...', '.YMMMmm..bb..', '..YMmm....bb.', '...YY......bb'];

export type Mood = 'idle' | 'think' | 'happy' | 'meh' | 'sad';

/** mood changes the owl's brows; `hit` changes to replay a gavel slam. */
export default function Courtroom({ mood = 'idle', hit = 0, slamming = false }: { mood?: Mood; hit?: number; slamming?: boolean }) {
  const brow = mood === 'sad' ? [[5, 6, 3], [8, 7, 3]] : mood === 'meh' ? [[5, 7, 6]] : mood === 'happy' ? [[6, 5, 4]] : [];
  return (
    <svg className={`court ${mood} ${slamming ? 'slamming' : ''}`} viewBox="0 0 200 76" preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" role="img" aria-label="A pixel-art owl judge in a wig sitting behind a wooden bench">
      <rect width="200" height="76" fill="#7b5cff" />
      {Array.from({ length: 20 }, (_, i) => <rect key={i} x={i * 10} width="1" height="76" fill="#6f4ff2" />)}
      <rect width="200" height="4" fill="#2f1580" /><rect y="4" width="200" height="1" fill="#b9a6ff" />
      {[34, 146].map((x) => (
        <g key={x} transform={`translate(${x} 10)`}>
          <rect width="20" height="34" fill="#2f1580" /><rect x="2" y="2" width="16" height="30" fill="#7df0ff" /><rect x="2" y="16" width="16" height="16" fill="#43c9f5" />
          <rect x="9" y="2" width="2" height="30" fill="#2f1580" /><rect x="2" y="15" width="16" height="2" fill="#2f1580" />
          <rect x="-1" y="34" width="22" height="2" fill="#b9a6ff" />
        </g>
      ))}
      {[4, 180].map((x) => (
        <g key={x} transform={`translate(${x} 5)`}>
          <rect width="16" height="60" fill="#2f5bff" /><rect x="3" width="3" height="60" fill="#6f93ff" /><rect x="10" width="3" height="60" fill="#1c3bc4" /><rect y="40" width="16" height="3" fill="#ffe14d" />
        </g>
      ))}
      <rect x="80" y="8" width="40" height="52" fill="#7d1260" /><rect x="82" y="10" width="36" height="50" fill="#e0398f" /><rect x="82" y="10" width="36" height="2" fill="#ff8fcb" />
      <rect x="78" y="6" width="44" height="3" fill="#ff8fcb" />
      <g transform="translate(88 32)"><g className="owl">
        <Pixels map={OWL} mirror />
        <g className="blink" fill="#38c6e0"><rect x="5" y="7" width="6" height="5" /><rect x="13" y="7" width="6" height="5" /></g>
        <g fill="#1b0b45">{brow.map(([x, y, w]) => <g key={x}><rect x={x} y={y} width={w} height="1" /><rect x={24 - x - w} y={y} width={w} height="1" /></g>)}</g>
      </g></g>
      <rect x="52" y="54" width="96" height="3" fill="#ff8fcb" /><rect x="52" y="57" width="96" height="2" fill="#7d1260" /><rect x="56" y="59" width="88" height="17" fill="#e0398f" />
      {[60, 88, 116].map((x) => <g key={x}><rect x={x} y="62" width="24" height="11" fill="#7d1260" /><rect x={x + 1} y="63" width="23" height="10" fill="#ff5fae" /></g>)}
      <rect x="121" y="52" width="13" height="2" fill="#7d1260" />
      <g key={hit} transform="translate(123 44)">
        <g className="gavel-down"><Pixels map={GAVEL_DOWN} /></g>
        <g className="gavel-up" transform="translate(4 -9)"><Pixels map={GAVEL_UP} /></g>
      </g>
      <g className="sparks" fill="#d8ff4f"><rect x="117" y="49" width="2" height="2" /><rect x="114" y="45" width="2" height="2" /><rect x="136" y="47" width="2" height="2" /><rect x="120" y="42" width="1" height="3" /><rect x="133" y="42" width="1" height="3" /></g>
    </svg>
  );
}
