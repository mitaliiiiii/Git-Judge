const CUP = ['...s..s.....', '..s..s......', '...s..s.....', '............', '.WWWWWWWW...', '.WccccccWWW.', '.WWWWWWWW.W.', '.WPPWWPPW.W.', '.WPPPPPPWWW.', '.WWPPPPWW...', '.WWWPPWWW...', '..WWWWWW....', 'SSSSSSSSSS..'];
const COLOR: Record<string, string> = { s: '#7df0ff', W: '#ffffff', c: '#7a3b1d', P: '#ff5fae', S: '#b18cff' };

/** Shows only when NEXT_PUBLIC_COFFEE_URL is a web address, so nobody lands on a dead link. */
export default function Coffee() {
  const url = process.env.NEXT_PUBLIC_COFFEE_URL;
  if (!url || !/^https:\/\//.test(url)) return null;
  return (
    <a className="btn coffee" href={url} target="_blank" rel="noreferrer">
      <svg viewBox="0 0 12 13" width="36" height="39" shapeRendering="crispEdges" aria-hidden>
        {CUP.flatMap((row, y) => [...row].map((c, x) => c !== '.' && <rect key={`${x}-${y}`} className={c === 's' ? 'steam' : undefined} x={x} y={y} width="1" height="1" fill={COLOR[c]} />))}
      </svg>
      Buy me a coffee
    </a>
  );
}
