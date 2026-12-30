import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

/** With GITHUB_DISK_CACHE=1, keeps API answers in .cache so local testing doesn't use up requests. Off by default. */
export async function devCache(key: string, load: () => Promise<any>): Promise<any> {
  if (process.env.GITHUB_DISK_CACHE !== '1') return load();
  const file = `.cache/api/${createHash('sha1').update(key).digest('hex')}.json`;
  try { return JSON.parse(await readFile(file, 'utf8')); } catch { /* not cached yet */ }
  const value = await load();
  await mkdir('.cache/api', { recursive: true });
  await writeFile(file, JSON.stringify(value));
  return value;
}
