import type { Day, Evidence, OutsidePR, RepoDeep, RepoLite } from './types';
import { devCache } from './devcache';
import { CourtError } from './errors';
import { pickSamples } from './inspect';
import { PROFILE, reposQuery } from './queries';
import { countsAsOutside, isTrivial, pickTop } from './score';

const API = 'https://api.github.com';
const AGENT = 'git-judge';
const headers = (): Record<string, string> => ({
  accept: 'application/vnd.github+json', 'user-agent': AGENT,
  ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
});

/** Fetch with a time limit and one retry for dropped connections and server errors. */
async function request(url: string, init: RequestInit = {}, ms = 15_000): Promise<Response> {
  for (let last = false; ; last = true) {
    try {
      const res = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(ms) });
      if (res.status < 500 || last) return res;
      await res.body?.cancel();
    } catch {
      if (last) throw new CourtError('upstream', "GitHub isn't answering right now.", 20);
    }
    await new Promise((r) => setTimeout(r, 400 + Math.random() * 400));
  }
}

function limited(res: Response): CourtError | null {
  const after = Number(res.headers.get('retry-after')), empty = res.headers.get('x-ratelimit-remaining') === '0';
  if (res.status !== 429 && !(res.status === 403 && (empty || after))) return null;
  const reset = Number(res.headers.get('x-ratelimit-reset')) - Date.now() / 1000;
  return new CourtError('busy', "So many cases that GitHub's request limit is used up.", Math.ceil(Math.max(5, after || (empty ? reset : 60) || 60)));
}

/** GET JSON. Returns null for the statuses in `soft` (missing, empty or hidden things). */
const get = (path: string, soft: number[] = []) => devCache(path, async () => {
  const res = await request(API + path, { headers: headers() });
  if (res.ok) return res.json();
  const busy = limited(res);
  if (busy) throw busy;
  if (soft.includes(res.status)) return null;
  throw new CourtError('upstream', `GitHub didn't answer properly (${res.status}).`, 20);
});

async function graphql(query: string, variables: Record<string, unknown>): Promise<any> {
  const res = await request(API + '/graphql', { method: 'POST', headers: headers(), body: JSON.stringify({ query, variables }) }, 20_000);
  const busy = limited(res);
  if (busy) throw busy;
  const body = await res.json();
  if (body.errors?.some((e: any) => e.type === 'RATE_LIMITED')) {
    throw new CourtError('busy', "So many cases that GitHub's request limit is used up.", Math.ceil(Math.max(5, Number(res.headers.get('x-ratelimit-reset')) - Date.now() / 1000 || 60)));
  }
  if (!body.data) throw new Error(`GraphQL ${res.status}: ${body.message ?? body.errors?.[0]?.message ?? 'no data'}`);
  return body.data;
}

export function parseCalendar(html: string): Day[] {
  const days: Day[] = [];
  for (const [tag] of html.matchAll(/<td[^>]*data-date=[^>]*>/g)) {
    const date = tag.match(/data-date="([\d-]+)"/)?.[1], level = tag.match(/data-level="(\d)"/)?.[1];
    if (date && level) days.push({ date, level: Number(level) });
  }
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

const getTree = (login: string, repo: string) => get(`/repos/${login}/${repo}/git/trees/HEAD?recursive=1`, [404, 409]);
const toFiles = (tree: any) => (tree?.tree ?? []).filter((f: any) => f.type === 'blob').map((f: any) => ({ path: f.path as string, size: (f.size ?? 0) as number }));

/** File contents come from the raw host, which doesn't use up API requests. */
async function samples(login: string, repo: string, files: { path: string; size: number }[]) {
  const all = await Promise.all(pickSamples(files).map(async (path) => {
    try {
      const res = await fetch(`https://raw.githubusercontent.com/${login}/${repo}/HEAD/${path.split('/').map(encodeURIComponent).join('/')}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      return res.ok ? { path, text: (await res.text()).slice(0, 80_000) } : null;
    } catch { return null; }
  }));
  return all.filter((s) => s !== null);
}

const missing = (u: string) => new CourtError('not_found', `There is no GitHub user called ${u}.`);
const isOrg = (u: string) => new CourtError('org', `${u} is an organization. The court only judges people.`);
function checkOptOut(login: string, bio: string | null) {
  if (/\bno-judge\b/i.test(bio ?? '')) throw new CourtError('opted_out', `${login} has opted out of being judged.`);
}
const searches = (u: string) => ({
  merged: `type:pr is:merged is:public author:${u} -user:${u} sort:created-desc`, all: `type:pr is:public author:${u}`,
  reviews: `type:pr is:public reviewed-by:${u} -author:${u}`, issues: `type:issue is:public author:${u}`,
});
type Step = (s: string) => void;

// ---- With a token: 2 GraphQL queries + 4 REST calls ----
const LEVELS = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
async function collectFast(username: string, step: Step): Promise<Evidence> {
  step('Calling the developer to the stand');
  const d = await graphql(PROFILE, { login: username, ...searches(username) });
  if (!d.owner) throw missing(username);
  if (d.owner.__typename !== 'User') throw isOrg(d.owner.login);
  const u = d.user;
  if (!u) throw new Error('GraphQL returned no user');
  checkOptOut(u.login, u.bio);
  const login: string = u.login;
  const repos: RepoLite[] = u.repositories.nodes.filter(Boolean).map((r: any) => ({
    name: r.name, fork: r.isFork, size: r.diskUsage ?? 0, stars: r.stargazerCount, forks: r.forkCount, language: r.primaryLanguage?.name ?? null,
    description: r.description, homepage: r.homepageUrl || null, hasPages: !!r.pages || /\.github\.io$/i.test(r.name), license: !!r.licenseInfo, createdAt: r.createdAt, pushedAt: r.pushedAt ?? r.createdAt,
  }));

  const pins: string[] = (u.pinnedItems.nodes ?? []).filter((p: any) => p?.owner?.login === login).map((p: any) => p.name);
  const picked = pickTop(repos, login, pins);
  if (picked.length) step(`Inspecting ${picked.map((r) => r.name).join(', ')}`);
  const [info, ...trees] = await Promise.all([
    picked.length ? graphql(reposQuery(picked.length), { login, id: u.id, ...Object.fromEntries(picked.map((r, i) => [`n${i}`, r.name])) }) : null,
    ...picked.map((r) => getTree(login, r.name)),
  ]);
  step('Reading the source code');
  const top: RepoDeep[] = await Promise.all(picked.map(async (r, i) => {
    const files = toFiles(trees[i]), x = info[`r${i}`];
    return {
      ...r, files, releases: x?.releases.totalCount ?? 0, samples: await samples(login, r.name, files),
      commits: (x?.defaultBranchRef?.target?.history?.nodes ?? []).filter((c: any) => c.parents.totalCount < 2).map((c: any) => ({ message: c.messageHeadline, date: c.authoredDate })),
    };
  }));
  step('The judge is deciding');
  return {
    login, name: u.name, avatar: u.avatarUrl, bio: u.bio, blog: u.websiteUrl || null, createdAt: u.createdAt, repos, top, pinned: u.pinnedItems.totalCount,
    days: u.contributionsCollection.contributionCalendar.weeks.flatMap((w: any) => w.contributionDays.map((x: any) => ({ date: x.date, level: Math.max(0, LEVELS.indexOf(x.contributionLevel)) }))),
    totalPRs: d.all.issueCount, reviews: d.reviews.issueCount, issues: d.issues.issueCount,
    outside: {
      total: d.merged.issueCount,
      sample: d.merged.nodes.filter((p: any) => p?.repository).map((p: any): OutsidePR => ({ repo: p.repository.nameWithOwner, title: p.title, url: p.url, stars: p.repository.stargazerCount, lines: p.additions + p.deletions, files: p.changedFiles })),
    },
  };
}

// ---- Without a token, or if GraphQL fails: about 18 REST calls ----
async function calendar(login: string): Promise<Day[]> {
  const res = await request(`https://github.com/users/${login}/contributions`, { headers: { 'user-agent': AGENT } });
  const days = res.ok ? parseCalendar(await res.text()) : [];
  // Never score someone as inactive because the heatmap failed to load.
  if (!days.length) throw new CourtError('upstream', "GitHub's heatmap didn't load.", 20);
  return days;
}
/** Reads the pinned repos from a profile page. null = unknown, which never costs points. */
export function parsePins(html: string, login: string): { count: number; names: string[] } | null {
  // With nothing pinned, GitHub shows "Popular repositories" in the same boxes. Those are its choice, not the owner's.
  if (/>\s*Popular repositories\s*</.test(html)) return { count: 0, names: [] };
  if (!html.includes('js-pinned-items-reorder-container') && !html.includes('user-profile')) return null;
  const items = html.split('pinned-item-list-item-content').slice(1);
  const own = items.map((x) => x.match(/href="\/([^/"]+)\/([^/"]+)"/)).filter((m) => m?.[1].toLowerCase() === login.toLowerCase());
  return { count: items.length, names: own.map((m) => m![2]) };
}
async function readPins(login: string) {
  try {
    const res = await fetch(`https://github.com/${login}`, { headers: { 'user-agent': AGENT }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
    return res.ok ? parsePins(await res.text(), login) : null;
  } catch { return null; }
}
async function collectSlow(username: string, step: Step): Promise<Evidence> {
  step('Calling the developer to the stand');
  const user = await get(`/users/${username}`, [404]);
  if (!user) throw missing(username);
  if (user.type !== 'User') throw isOrg(user.login);
  checkOptOut(user.login, user.bio);
  const login: string = user.login;

  step('Reading the heatmap and repo list');
  const s = searches(login);
  const q = (query: string, n = 1) => get(`/search/issues?per_page=${n}&q=${encodeURIComponent(query)}`, [422]);
  const [repoList, days, pins, merged, all, reviews, issues] = await Promise.all([
    get(`/users/${login}/repos?per_page=100&sort=pushed&type=owner`), calendar(login), readPins(login), q(s.merged, 50), q(s.all), q(s.reviews), q(s.issues),
  ]);
  const repos: RepoLite[] = repoList.map((r: any) => ({
    name: r.name, fork: r.fork, size: r.size, stars: r.stargazers_count, forks: r.forks_count, language: r.language, description: r.description,
    homepage: r.homepage || null, hasPages: !!r.has_pages, license: !!r.license, createdAt: r.created_at, pushedAt: r.pushed_at ?? r.created_at,
  }));

  const top: RepoDeep[] = [];
  for (const r of pickTop(repos, login, pins?.names)) {
    step(`Inspecting ${r.name}`);
    const base = `/repos/${login}/${r.name}`;
    const [tree, commits, releases] = await Promise.all([getTree(login, r.name), get(`${base}/commits?author=${login}&per_page=100`, [404, 409]), get(`${base}/releases?per_page=5`, [404])]);
    const files = toFiles(tree);
    top.push({
      ...r, files, releases: releases?.length ?? 0, samples: await samples(login, r.name, files),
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
    repos, top, days, pinned: pins?.count ?? null, totalPRs: all?.total_count ?? 0, reviews: reviews?.total_count ?? 0, issues: issues?.total_count ?? 0,
    outside: { total: merged?.total_count ?? 0, sample: sampled },
  };
}

export async function collect(username: string, step: Step): Promise<Evidence> {
  if (process.env.GITHUB_TOKEN) {
    try { return await collectFast(username, step); } catch (e) {
      if (e instanceof CourtError) throw e;
      console.error('GraphQL path failed, using REST:', e);
    }
  }
  return collectSlow(username, step);
}
