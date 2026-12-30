// The judge and the clouds are small pixel maps, so there are no image files and the share card can reuse them.
const PAL: Record<string, string> = {
  W: '#ffffff', w: '#ccd8ea', B: '#ff8a3d', b: '#e0662a', K: '#10182e', E: '#ffffff', Y: '#ffd53d', y: '#f0a51e',
  R: '#17213f', r: '#33436f', C: '#ffffff', M: '#a85a2c', m: '#7c3d1c', L: '#cf8048', c: '#ffffff', d: '#d9ecff',
  N: '#1a5cf0', n: '#7db5ff', G: '#35c987', g: '#1c9561', P: '#ff6b7d', p: '#d63a55', T: '#e9b06c', t: '#c4854a', u: '#8f5a2c',
};
// Left half of the owl; the right half is mirrored.
const OWL_HALF = [
  '........WWWW', '......WWWWWW', '....WWWwWWWw', '...WWwWWWwWW', '..WWWWwWWWWW', '..WwWBBBBBBB', '.WWWBBBBBBBB', '.WwWBEEEEEBB',
  '.WWWBEEEEEEB', '.WwBBEEKKEEB', '.WWWBEEKKEEY', '.WwWBBEEEEBY', '.WWWBBBBBBBy', '..WWbBBBBBBB', '...RRbbbbCCC', '..RRRRRRCCCC',
  '.RRRRRRRRCCC', 'RRRRrRRRRRCC', 'RRRRrRRRRRRC', 'RRRRrRRRRRRR', 'RRRRrRRRRRRR', 'RRRRrRRRRRRR',
];
export const OWL = OWL_HALF.map((half) => half + [...half].reverse().join(''));
export const GAVEL_DOWN = ['.MMMMMM......', 'YMLLLLMY.....', 'YMLLLLMY.....', '.MMMMMMbbbbbb', '.MMMMMMmmmmmm', 'YMMMMMMY.....', 'YmmmmmmY.....', '.mmmmmm......'];
export const GAVEL_UP = ['....YY.......', '...MMMMY.....', '..MLLLMMY....', '.MLLLMMmm....', 'YMLLMMmmbb...', '.YMMMmm..bb..', '..YMmm....bb.', '...YY......bb'];
export const CLOUD = ['......cccc..........', '....cccccccc..ccc...', '..ccccccccccccccccc.', '.ccccccccccccccccccc', 'cccccccccccccccccccc', '..ddddddddddddddd...'];

/** The closed evidence box. The lid is separate so it can fly off. */
export const LID = ['..uuuuuuuuuuuuuuuuuuuu..', '.uTTTTTTTTTTTTTTTTTTTTu.', 'uTTTTTTTTTTTTTTTTTTTTTTu', 'uttttttttttttttttttttttu', 'uuuuuuuuuuuuuuuuuuuuuuuu'];
export const BOX = [
  '.uTTTTTTTTTTTTTTTTTTTTu.', '.uTTTTTTTTuuuuTTTTTTTTu.', '.uTTTTTTTTTTTTTTTTTTTTu.', '.uTTppppppppppppppppTTu.', '.uTTpWWWWWWWWWWWWWWpTTu.', '.uTTpWWWKKWWWWKKWWWpTTu.',
  '.uTTpWWWKKWWWWKKWWWpTTu.', '.uTTpWWWWWWWWWWWWWWpTTu.', '.uTTppppppppppppppppTTu.', '.uTTTTTTTTTTTTTTTTTTTTu.', '.uttttttttttttttttttttu.', '.uuuuuuuuuuuuuuuuuuuuuu.',
];
export const COIN = ['..KKKK..', '.KYYYYK.', 'KYWWYYyK', 'KYWYYYyK', 'KYYYYYyK', 'KYYYYyyK', '.KyyyyK.', '..KKKK..'];
/** One small picture per category. */
export const ICONS: Record<string, string[]> = {
  projects: ['.....KK.....', '....KPPK....', '...KPPPPK...', '..KPPPPPPK..', '.KPPPPPPPPK.', 'KKKKKKKKKKKK', '.KWWWWWWWWK.', '.KWnnWKKWWK.', '.KWnnWKMKWK.', '.KWWWWKMKWK.', '.KWWWWKMKWK.', '.KKKKKKKKKK.'],
  practices: ['....KKKK....', '.KK.KwwK.KK.', 'KwwKKwwKKwwK', 'KwwwwwwwwwwK', '.KwwwKKwwwK.', 'KKwwKYYKwwKK', 'KKwwKYYKwwKK', '.KwwwKKwwwK.', 'KwwwwwwwwwwK', 'KwwKKwwKKwwK', '.KK.KwwK.KK.', '....KKKK....'],
  outside: ['...KKKKKK...', '..KnnGGnnK..', '.KnGGGGnnnK.', 'KnnGGGnnnnnK', 'KnnnGnnnGGnK', 'KnnnnnnGGGGK', 'KnGGnnnGGGnK', 'KnGGGnnnGGnK', 'KnnGGnnnnnnK', '.KnGnnnnnnK.', '..KnnnnnnK..', '...KKKKKK...'],
  consistency: ['.....KK.....', '....KPK.....', '....KPPK....', '...KPPPK.K..', '..KPPPPPKPK.', '.KPPBBPPPPK.', '.KPBBBBPPPK.', 'KPPBYYBBPPPK', 'KPBBYYYBBPPK', 'KPBYYWYYBPPK', '.KPBYWWYBPK.', '..KKKKKKKK..'],
  depth: ['............', '..KKKKKKKK..', '.KnWnnnnNNK.', 'KnWnnnnnnNNK', 'KKKKKKKKKKKK', '.KnnWnnNNNK.', '.KnnWnnNNNK.', '..KnnWnNNK..', '...KnnnNK...', '....KnNK....', '.....KK.....', '............'],
  profile: ['KKKKKKKKKKKK', 'KNNNNNNNNNNK', 'KWWWWWWWWWWK', 'KWWKKKWWWWWK', 'KWKBBBKWNNWK', 'KWKBBBKWWWWK', 'KWWKKKWWNNWK', 'KWKRRRKWWWWK', 'KKRRRRRKNNWK', 'KWWWWWWWWWWK', 'KWWWWWWWWWWK', 'KKKKKKKKKKKK'],
  testing: ['.KKKKKKKKKK.', 'KGGGGGGggggK', 'KGGGGGGgggWK', 'KGGGGGGggWWK', 'KGWGGGGgWWgK', 'KGWWGGGWWggK', 'KGGWWGWWgggK', '.KGGWWWgggK.', '.KGGGWGgggK.', '..KGGGgggK..', '...KGGggK...', '....KKKK....'],
};

export type Rect = { x: number; y: number; w: number; fill: string };
/** Joins equal neighbours in a row into one rectangle. */
export function rects(map: string[]): Rect[] {
  const out: Rect[] = [];
  map.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      let w = 1;
      while (row[x + w] === row[x]) w++;
      if (row[x] !== '.') out.push({ x, y, w, fill: PAL[row[x]] });
      x += w;
    }
  });
  return out;
}

/** The same art as an image address, for the share card. */
export function pixelImage(map: string[]): string {
  const body = rects(map).map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="1" fill="${r.fill}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${map[0].length * 20}" height="${map.length * 20}" viewBox="0 0 ${map[0].length} ${map.length}" shape-rendering="crispEdges">${body}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}
