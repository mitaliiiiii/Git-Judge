// Shared cache: Upstash Redis when configured, otherwise this process's memory.
const url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
const g = globalThis as unknown as { __court?: Map<string, { v: string; exp: number }> };
const mem = (g.__court ??= new Map());

async function redis(...cmd: (string | number)[]): Promise<any> {
  const res = await fetch(url!, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(cmd), cache: 'no-store', signal: AbortSignal.timeout(3000) });
  if (!res.ok) throw new Error(`Cache error ${res.status}`);
  return (await res.json()).result;
}
function local(key: string) {
  const hit = mem.get(key);
  if (hit && hit.exp > Date.now()) return hit;
  mem.delete(key);
}
function setLocal(key: string, v: string, seconds: number) {
  if (mem.size >= 2000) mem.delete(mem.keys().next().value!);
  mem.set(key, { v, exp: Date.now() + seconds * 1000 });
}

export async function read<T>(key: string): Promise<T | null> {
  try {
    const v = url && token ? await redis('GET', key) : local(key)?.v;
    return v ? JSON.parse(v) : null;
  } catch (e) { console.error(e); return null; }
}
export async function write(key: string, value: unknown, seconds: number) {
  const v = JSON.stringify(value);
  try { if (url && token) await redis('SET', key, v, 'EX', seconds); else setLocal(key, v, seconds); } catch (e) { console.error(e); }
}
/** Counts a hit in the current minute and says whether it is within the limit. */
export async function allow(who: string, limit: number): Promise<boolean> {
  const key = `hits:${who}:${Math.floor(Date.now() / 60_000)}`;
  try {
    if (url && token) {
      const n = await redis('INCR', key);
      if (n === 1) await redis('EXPIRE', key, 90);
      return n <= limit;
    }
    const n = Number(local(key)?.v ?? 0) + 1;
    setLocal(key, String(n), 90);
    return n <= limit;
  } catch (e) { console.error(e); return true; }
}
