import type { Rating } from './types';
import { collect } from './github';
import { scoreEvidence } from './score';
import { read, write } from './store';

const key = (u: string) => `rating:v2:${u.toLowerCase()}`;
const running = new Map<string, { listeners: Set<(s: string) => void>; result: Promise<Rating> }>();

export const cachedRating = (u: string) => read<Rating>(key(u));

/** Rates a user. People asking for the same user at the same time share one run. */
export async function rate(username: string, step: (s: string) => void): Promise<Rating> {
  const k = key(username);
  let job = running.get(k);
  if (job) job.listeners.add(step);
  else {
    const listeners = new Set([step]);
    const result = (async () => {
      const rating = scoreEvidence(await collect(username, (s) => listeners.forEach((l) => l(s))));
      await write(k, rating, 86_400);
      return rating;
    })().finally(() => running.delete(k));
    job = { listeners, result };
    running.set(k, job);
  }
  return job.result;
}
