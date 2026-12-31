// Shared storage: Upstash Redis when configured. This process's memory is the fallback, also if Redis has an outage.
const g = globalThis as unknown as { __court?: Map<string, { v: string; exp: number }> };
const mem = (g.__court ??= new Map());
// Vercel's Upstash integration may use the KV_ names.
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

const memory = {
  get(key: string): string | null {
    const hit = mem.get(key);
    if (hit && hit.exp > Date.now()) return hit.v;
    mem.delete(key);
    return null;
  },
  set(key: string, v: string, seconds: number) {
    mem.delete(key);
    if (mem.size >= 5000) mem.delete(mem.keys().next().value!);
    mem.set(key, { v, exp: Date.now() + seconds * 1000 });
  },
};
async function redis(...cmd: (string | number)[]): Promise<any> {
  const res = await fetch(url!, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(cmd), cache: 'no-store', signal: AbortSignal.timeout(2500) });
  if (!res.ok) throw new Error(`Redis error ${res.status}`);
  return (await res.json()).result;
}
async function either<T>(remote: () => Promise<T>, local: () => T): Promise<T> {
  if (url && token) try { return await remote(); } catch (e) { console.error('Redis unavailable, using memory:', e); }
  return local();
}

export async function read<T>(key: string): Promise<T | null> {
  const v = await either(() => redis('GET', key), () => memory.get(key));
  return v ? JSON.parse(v) : null;
}
export async function write(key: string, value: unknown, seconds: number) {
  const v = JSON.stringify(value);
  await either(() => redis('SET', key, v, 'EX', seconds), () => memory.set(key, v, seconds));
}
export const remove = (key: string) => either(() => redis('DEL', key), () => mem.delete(key));

/** Takes a lock that expires by itself. Returns false if someone else holds it. */
export const claim = (key: string, seconds: number): Promise<boolean> => either(
  async () => (await redis('SET', key, '1', 'NX', 'EX', seconds)) === 'OK',
  () => { if (memory.get(key)) return false; memory.set(key, '1', seconds); return true; },
);
/** Counts a hit in the current minute and says whether it is within the limit. */
export async function allow(who: string, limit: number): Promise<boolean> {
  const key = `hits:${who}:${Math.floor(Date.now() / 60_000)}`;
  return either(async () => {
    const n = await redis('INCR', key);
    if (n === 1) await redis('EXPIRE', key, 90);
    return n <= limit;
  }, () => {
    const n = Number(memory.get(key) ?? 0) + 1;
    memory.set(key, String(n), 90);
    return n <= limit;
  });
}

async function scan(match: string, use: (keys: string[]) => Promise<unknown>) {
  for (let at = '0', i = 0; i < 50; i++) {
    const [next, keys]: [string, string[]] = await redis('SCAN', at, 'MATCH', match, 'COUNT', 500);
    if (keys.length) await use(keys);
    if ((at = String(next)) === '0') break;
  }
}

// How many different profiles were judged. Redis keeps a HyperLogLog: about 1% off at worst, tiny, and it stores no names.
const JUDGED = 'stats:judged', judgedHere = new Set<string>();
export const countJudged = (login: string) => either(() => redis('PFADD', JUDGED, login.toLowerCase()), () => judgedHere.add(login.toLowerCase()));
export const judgedTotal = (): Promise<number> => either(async () => {
  const n: number = await redis('PFCOUNT', JUDGED);
  if (n && !(await claim('stats:recount', 86_400))) return n;
  // Once a day, and the first time, add whoever has a saved report, so nobody judged before the counter existed is missed.
  await scan('rating:*', (keys) => redis('PFADD', JUDGED, ...new Set(keys.map((k) => k.split(':')[2]))));
  return redis('PFCOUNT', JUDGED);
}, () => judgedHere.size);

// The saved reports with the most points, best first. Bump the version together with the one in the report keys.
const BEST = 'stats:best:v5', SEEDED = 'stats:best:v5:seeded', bestHere = new Map<string, number>();
export const setBest = (key: string, points: number) => either(() => redis('ZADD', BEST, points, key), () => bestHere.set(key, points));
export const dropBest = (key: string) => either(() => redis('ZREM', BEST, key), () => bestHere.delete(key));
export const best = <T>(n: number, match: string, points: (v: T) => number | null): Promise<T[]> => either(async () => {
  // The first time, rank everyone who was judged before this list existed.
  if (await claim(SEEDED, 365 * 86_400)) try {
    await scan(match, async (keys) => {
      for (let i = 0; i < keys.length; i += 50) {
        const some = keys.slice(i, i + 50), values: (string | null)[] = await redis('MGET', ...some);
        const add = values.flatMap((v, j) => { const p = v && points(JSON.parse(v)); return p ? [p, some[j]] : []; });
        if (add.length) await redis('ZADD', BEST, ...add);
      }
    });
  } catch (e) { await remove(SEEDED); throw e; }
  const keys: string[] = await redis('ZREVRANGE', BEST, 0, n - 1);
  if (!keys.length) return [];
  const values: (string | null)[] = await redis('MGET', ...keys);
  const gone = keys.filter((_, i) => !values[i]); // expired after a month
  if (gone.length) await redis('ZREM', BEST, ...gone);
  return values.flatMap((v) => (v ? [JSON.parse(v)] : []));
}, () => [...bestHere].sort((a, b) => b[1] - a[1]).slice(0, n).flatMap(([k]) => { const v = memory.get(k); return v ? [JSON.parse(v)] : []; }));
