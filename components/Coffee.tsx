const CUP = ['...s..s.....', '..s..s......', '...s..s.....', '............', '.WWWWWWWW...', '.WccccccWWW.', '.WWWWWWWW.W.', '.WPPWWPPW.W.', '.WPPPPPPWWW.', '.WWPPPPWW...', '.WWWPPWWW...', '..WWWWWW....', 'SSSSSSSSSS..'];
const COLOR: Record<string, string> = { s: '#b79be8', W: '#f7808c', c: '#7a3b1d', P: '#ffffff', S: '#8d62cf' };

/** Set NEXT_PUBLIC_COFFEE_URL to use another page, or to "off" to hide the button. */
export default function Coffee() {
  const url = process.env.NEXT_PUBLIC_COFFEE_URL || 'https://buymeacoffee.com/meenall';
  if (!/^https:\/\//.test(url)) return null;
  return (
    <a className="btn coffee" href={url} target="_blank" rel="noreferrer" aria-label="Buy me a coffee">
      <svg viewBox="0 0 12 13" width="28" height="30" shapeRendering="crispEdges" aria-hidden>
        {CUP.flatMap((row, y) => [...row].map((c, x) => c !== '.' && <rect key={`${x}-${y}`} className={c === 's' ? 'steam' : undefined} x={x} y={y} width="1" height="1" fill={COLOR[c]} />))}
      </svg>
      <span><i>Buy me a </i>coffee</span>
    </a>
  );
}
