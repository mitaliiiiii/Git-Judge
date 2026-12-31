import type { Rating } from './types';
import { CourtError, type Code } from './errors';
import { collect } from './github';
import { scoreEvidence } from './score';
import { best, claim, countJudged, dropBest, read, remove, setBest, write } from './store';

const FRESH = 86_400_000;       // reuse a report for a day
const KEEP = 30 * 86_400;       // keep it a month, for shared links and for when GitHub is unavailable
const AT_ONCE = 8, LINE = 60;   // cases judged at the same time, and waiting, per server
const CLOSED = 'court:closed';
type Step = (s: string) => void;

const key = (u: string) => `rating:v5:${u.toLowerCase()}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isFresh = (r: Rating | null): r is Rating => !!r && Date.now() - +new Date(r.judgedAt) < FRESH;

export const savedRating = (u: string) => read<Rating>(key(u));
export async function freshRating(u: string) { const r = await savedRating(u); return isFresh(r) ? r : null; }

// Many people share a score like 9.3, so the three sub-scores decide the order between them.
const points = (r: Rating) => (r.score === null ? null : r.score + r.extra.reduce((sum, x) => sum + x.score, 0) / 1000);
/** The highest rated profiles so far. A few extra are read, in case some have expired. */
export const topRated = async (n = 3) => (await best<Rating>(n + 5, key('*'), points)).slice(0, n).map((r) => ({ login: r.login, avatar: r.avatar, score: r.score!, rank: r.rank }));

// A small waiting line, so a crowd can't open hundreds of GitHub connections at once.
let active = 0;
const line: { go: () => void; step: Step }[] = [];
const announce = () => line.forEach((w, i) => w.step(`You are number ${i + 1} in line`));
async function enter(step: Step) {
  if (active < AT_ONCE) { active++; return; }
  if (line.length >= LINE) throw new CourtError('busy', 'The courtroom is packed.', 20);
  await new Promise<void>((go) => { line.push({ go, step }); step(`You are number ${line.length} in line`); });
}
function leave() {
  const next = line.shift();
  if (next) { next.go(); announce(); } else active--; // a waiting case takes over the slot
}

async function judge(username: string, step: Step): Promise<Rating> {
  const k = key(username), lock = `lock:${k}`, miss = `miss:${username.toLowerCase()}`;
  const known = await read<{ code: Code; message: string }>(miss);
  if (known) throw new CourtError(known.code, known.message);
  const old = await savedRating(username);
  const until = await read<number>(CLOSED);
  if (until && until > Date.now()) {
    if (old) return old;
    throw new CourtError('busy', "So many cases that GitHub's request limit is used up.", Math.ceil((until - Date.now()) / 1000));
  }

  // Another server may already be on this case. Wait for its result instead of doing the work twice.
  for (let i = 0; !(await claim(lock, 90)); i++) {
    if (i === 0) step('This case is already being heard');
    if (i >= 25) { if (old) return old; throw new CourtError('busy', 'This case is taking a while.', 15); }
    await sleep(1500);
    const done = await freshRating(username);
    if (done) return done;
  }
  try {
    await enter(step);
    try {
      const rating = scoreEvidence(await collect(username, step));
      const p = points(rating);
      await Promise.all([write(k, rating, KEEP), countJudged(username), p === null ? dropBest(k) : setBest(k, p)]);
      return rating;
    } finally { leave(); }
  } catch (e) {
    if (e instanceof CourtError) {
      if (e.code === 'not_found' || e.code === 'org' || e.code === 'opted_out') {
        await Promise.all([write(miss, { code: e.code, message: e.message }, 600), remove(k), dropBest(k)]);
        throw e;
      }
      // GitHub said stop: every server holds off until the limit resets.
      if (e.code === 'busy' && e.message.includes('limit')) await write(CLOSED, Date.now() + e.retryIn! * 1000, e.retryIn!);
    }
    if (old) return old; // yesterday's report beats an error page
    throw e;
  } finally { await remove(lock); }
}

const running = new Map<string, { listeners: Set<Step>; last?: string; result: Promise<Rating> }>();
/** Rates a user. People asking for the same user at the same time share one run. */
export function rate(username: string, step: Step): Promise<Rating> {
  const k = key(username);
  let job = running.get(k);
  if (job) {
    job.listeners.add(step);
    if (job.last) step(job.last);
  } else {
    const listeners = new Set([step]);
    const j: { listeners: Set<Step>; last?: string; result: Promise<Rating> } = { listeners, result: null! };
    j.result = judge(username, (s) => { j.last = s; listeners.forEach((l) => l(s)); }).finally(() => running.delete(k));
    running.set(k, job = j);
  }
  return job.result;
}
