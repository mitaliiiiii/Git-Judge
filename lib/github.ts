import type { Day, Evidence, OutsidePR, RepoDeep, RepoLite } from './types';
import { pickSamples } from './inspect';
import { countsAsOutside, isTrivial, pickTop } from './score';
import { devCache } from './devcache';

export class CourtError extends Error {
  constructor(public code: 'not_found' | 'org' | 'opted_out' | 'busy' | 'upstream', message: string) { super(message); }
}
const API = 'https://api.github.com';
const headers = (): Record<string, string> => ({
  accept: 'application/vnd.github+json', 'user-agent': 'commit-and-punishment',
  ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
});

/** GET JSON. Returns null for the statuses in `soft` (missing, empty or hidden things). */
const get = (path: string, soft: number[] = []) => devCache(path, () => fetchJson(path, soft));
async function fetchJson(path: string, soft: number[]): Promise<any> {
  const res = await fetch(API + path, { headers: headers(), cache: 'no-store', signal: AbortSignal.timeout(15_000) });
  if (res.ok) return res.json();
  if (res.status === 429 || (res.status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after')))) {
    const reset = Number(res.headers.get('x-ratelimit-reset')) * 1000;
    const mins = Math.max(1, Math.ceil((reset - Date.now()) / 60_000)) || 1;
    throw new CourtError('busy', `The court has hit GitHub's request limit. Try again in about ${mins} minute${mins === 1 ? '' : 's'}.`);
  }
  if (soft.includes(res.status)) return null;
  throw new CourtError('upstream', `GitHub didn't answer properly (${res.status}). Try again in a moment.`);
}

export function parseCalendar(html: string): Day[] {
  const days: Day[] = [];
  for (const [tag] of html.matchAll(/<td[^>]*data-date=[^>]*>/g)) {
    const date = tag.match(/data-date="([\d-]+)"/)?.[1], level = tag.match(/data-level="(\d)"/)?.[1];
    if (date && level) days.push({ date, level: Number(level) });
  }
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

const LEVELS = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
async function calendar(login: string): Promise<Day[]> {
  if (process.env.GITHUB_TOKEN) {
    try {
      const query = 'query($l:String!){user(login:$l){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionLevel}}}}}}';
      const res = await fetch(API + '/graphql', { method: 'POST', headers: headers(), body: JSON.stringify({ query, variables: { l: login } }), signal: AbortSignal.timeout(15_000) });
      const weeks = (await res.json())?.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
      if (weeks) return weeks.flatMap((w: any) => w.contributionDays.map((d: any) => ({ date: d.date, level: Math.max(0, LEVELS.indexOf(d.contributionLevel)) })));
    } catch { /* use the public page instead */ }
  }
  const res = await fetch(`https://github.com/users/${login}/contributions`, { headers: { 'user-agent': 'commit-and-punishment' }, cache: 'no-store', signal: AbortSignal.timeout(15_000) });
  const days = res.ok ? parseCalendar(await res.text()) : [];
  // Never score someone as inactive because the heatmap failed to load.
  if (!days.length) throw new CourtError('upstream', "GitHub's heatmap didn't load. Try again in a moment.");
  return days;
}

const lite = (r: any): RepoLite => ({
  name: r.name, fork: r.fork, size: r.size, stars: r.stargazers_count, forks: r.forks_count, language: r.language, description: r.description,
  homepage: r.homepage || null, hasPages: !!r.has_pages, license: !!r.license, createdAt: r.created_at, pushedAt: r.pushed_at ?? r.created_at,
});

/** Pinned repos appear only on the profile page and in GraphQL. null = unknown, which never costs points. */
async function pinnedCount(login: string): Promise<number | null> {
  try {
    const res = await fetch(`https://github.com/${login}`, { headers: { 'user-agent': 'commit-and-punishment' }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const html = await res.text();
    return html.includes('js-pinned-items-reorder-container') || html.includes('user-profile') ? (html.match(/pinned-item-list-item-content/g) ?? []).length : null;
  } catch { return null; }
}

/** File contents come from the raw host, which doesn't use up API requests. */
async function sample(login: string, repo: string, path: string) {
  try {
    const res = await fetch(`https://raw.githubusercontent.com/${login}/${repo}/HEAD/${path.split('/').map(encodeURIComponent).join('/')}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    return res.ok ? { path, text: (await res.text()).slice(0, 80_000) } : null;
  } catch { return null; }
}

export async function collect(username: string, step: (s: string) => void): Promise<Evidence> {
  step('Calling the developer to the stand');
  const user = await get(`/users/${username}`, [404]);
  if (!user) throw new CourtError('not_found', `There is no GitHub user called ${username}.`);
  if (user.type !== 'User') throw new CourtError('org', `${user.login} is an organization. The court only judges people.`);
  if (/\bno-judge\b/i.test(user.bio ?? '')) throw new CourtError('opted_out', `${user.login} has opted out of being judged.`);
  const login: string = user.login;

  step('Reading the heatmap and repo list');
  const q = (s: string, n = 1) => get(`/search/issues?per_page=${n}&sort=created&q=${encodeURIComponent(s)}`, [422]);
  const [repoList, days, pinned, merged, all, reviews, issues] = await Promise.all([
    get(`/users/${login}/repos?per_page=100&sort=pushed&type=owner`), calendar(login), pinnedCount(login),
    q(`type:pr is:merged is:public author:${login} -user:${login}`, 50), q(`type:pr is:public author:${login}`),
    q(`type:pr is:public reviewed-by:${login} -author:${login}`), q(`type:issue is:public author:${login}`),
  ]);
  const repos: RepoLite[] = repoList.map(lite);

  const top: RepoDeep[] = [];
  for (const r of pickTop(repos, login)) {
    step(`Inspecting ${r.name}`);
    const base = `/repos/${login}/${r.name}`;
    const [tree, commits, releases] = await Promise.all([
      get(`${base}/git/trees/HEAD?recursive=1`, [404, 409]),
      get(`${base}/commits?author=${login}&per_page=100`, [404, 409]),
      get(`${base}/releases?per_page=5`, [404]),
    ]);
    const files = (tree?.tree ?? []).filter((f: any) => f.type === 'blob').map((f: any) => ({ path: f.path as string, size: (f.size ?? 0) as number }));
    top.push({
      ...r, files, releases: releases?.length ?? 0,
      samples: (await Promise.all(pickSamples(files).map((p) => sample(login, r.name, p)))).filter((s) => s !== null),
      commits: (commits ?? []).filter((c: any) => (c.parents?.length ?? 0) < 2).map((c: any) => ({ message: c.commit.message, date: c.commit.author?.date ?? '' })),
    });
  }

  step('Questioning outside witnesses');
  const sampled: OutsidePR[] = (merged?.items ?? []).map((i: any) => ({ repo: i.repository_url.split('/repos/')[1], title: i.title, url: i.html_url, stars: null, lines: null, files: null }));
  // Look closely at up to four merges from different projects; one call gives both the change size and the project's stars.
  const seen = new Set<string>();
  const close = [...sampled].sort((a, b) => Number(isTrivial(a)) - Number(isTrivial(b))).filter((p) => countsAsOutside(p.repo) && !seen.has(p.repo) && seen.add(p.repo)).slice(0, 4);
  await Promise.all(close.map(async (p) => {
    const d = await get(`/repos/${p.repo}/pulls/${p.url.split('/').pop()}`, [404, 451]);
    if (!d) return;
    p.lines = d.additions + d.deletions; p.files = d.changed_files;
    sampled.filter((x) => x.repo === p.repo).forEach((x) => { x.stars = d.base?.repo?.stargazers_count ?? null; });
  }));

  step('The judge is deciding');
  return {
    login, name: user.name, avatar: user.avatar_url, bio: user.bio, blog: user.blog || null, createdAt: user.created_at,
    repos, top, days, pinned, totalPRs: all?.total_count ?? 0, reviews: reviews?.total_count ?? 0, issues: issues?.total_count ?? 0,
    outside: { total: merged?.total_count ?? 0, sample: sampled },
  };
}
