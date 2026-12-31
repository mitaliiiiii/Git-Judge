import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { CourtError } from '../lib/errors';
import { rate, savedRating, topRated } from '../lib/rate';
import { judgedTotal, setBest, write } from '../lib/store';

// A pretend GitHub, to see how the site behaves under load and when GitHub misbehaves.
process.env.GITHUB_TOKEN = 'test';
let calls = 0, now = 0, peak = 0, mode: 'ok' | 'limited' | 'down' | 'graphql-broken' = 'ok', bio = '';
const json = (b: unknown, status = 200, headers = {}) => new Response(JSON.stringify(b), { status, headers });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const repoNode = (name: string) => ({ name, isFork: false, diskUsage: 50, stargazerCount: 3, forkCount: 0, description: 'd', homepageUrl: null, createdAt: '2025-01-01T00:00:00Z', pushedAt: '2025-09-01T00:00:00Z', primaryLanguage: { name: 'Go' }, licenseInfo: null, pages: null });
globalThis.fetch = (async (input: string, init?: RequestInit) => {
  const url = String(input);
  if (url.includes('raw.githubusercontent')) return new Response('func main() {}');
  calls++;
  if (mode === 'limited') return json({}, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.ceil(Date.now() / 1000) + 900) });
  if (mode === 'down') throw new TypeError('fetch failed');
  if (url.endsWith('/graphql')) {
    const { query, variables: v } = JSON.parse(String(init!.body));
    if (mode === 'graphql-broken') return json({ message: 'nope' }, 400);
    if (!query.includes('query Profile')) { await sleep(5); now--; return json({ data: Object.fromEntries(['r0', 'r1'].map((k) => [k, { releases: { totalCount: 1 }, defaultBranchRef: { target: { history: { nodes: [{ messageHeadline: 'Add the first parser', authoredDate: '2025-03-01T00:00:00Z', parents: { totalCount: 1 } }] } } } }])) }); }
    peak = Math.max(peak, ++now);
    await sleep(5);
    if (v.login === 'ghost') { now--; return json({ data: { owner: null, user: null }, errors: [{ type: 'NOT_FOUND' }] }); }
    if (bio) now--;
    return json({ data: {
      owner: { __typename: 'User', login: v.login },
      user: { id: 'U1', login: v.login, name: 'N', avatarUrl: '', bio, websiteUrl: null, createdAt: '2020-01-01T00:00:00Z', pinnedItems: { totalCount: 2 }, contributionsCollection: { contributionCalendar: { weeks: [{ contributionDays: [{ date: '2026-01-01', contributionLevel: 'THIRD_QUARTILE' }] }] } }, repositories: { nodes: [repoNode('one'), repoNode('two')] } },
      merged: { issueCount: 1, nodes: [{ title: 'Add retries', url: 'u', additions: 90, deletions: 9, changedFiles: 3, repository: { nameWithOwner: 'a/b', stargazerCount: 900 } }] }, all: { issueCount: 4 }, reviews: { issueCount: 1 }, issues: { issueCount: 1 },
    } });
  }
  if (url.includes('/git/trees/')) return json({ tree: [{ type: 'blob', path: 'main.go', size: 900 }] });
  if (url.includes('/contributions')) return new Response('<td data-date="2026-01-01" data-level="3"></td>');
  if (url.includes('/search/')) return json({ total_count: 0, items: [] });
  if (/\/users\/[^/]+$/.test(url)) return json({ login: 'slow', type: 'User', name: 'N', created_at: '2020-01-01T00:00:00Z' });
  return json([]);
}) as typeof fetch;

const quiet = () => {};
const old = async (u: string) => {
  const r = await rate(u, quiet);
  await write(`rating:v5:${u}`, { ...r, judgedAt: new Date(Date.now() - 3 * 86_400_000).toISOString() }, 999);
};
beforeEach(async () => { calls = now = peak = 0; mode = 'ok'; bio = ''; await write('court:closed', 0, 1); });

test('a profile costs 4 API calls with two repos', async () => {
  const r = await rate('sam', quiet);
  assert.equal(calls, 4);
  assert.equal(r.heat.levels, '3');
  assert.ok(r.score! > 0);
});
test('500 people asking for one profile cause one run', async () => {
  await Promise.all(Array.from({ length: 500 }, () => rate('viral', quiet)));
  assert.equal(calls, 4);
});
test('a crowd is served 8 at a time, and the overflow is told to come back', async () => {
  const steps = new Set<string>();
  const out = await Promise.allSettled(Array.from({ length: 200 }, (_, i) => rate(`user${i}`, (s) => steps.add(s))));
  const ok = out.filter((o) => o.status === 'fulfilled').length;
  assert.equal(ok, 68);
  assert.ok(peak <= 8, `peak ${peak}`);
  assert.ok(steps.has('You are number 1 in line'));
  assert.ok(out.every((o) => o.status === 'fulfilled' || (o.reason instanceof CourtError && o.reason.retryIn! > 0)));
  assert.ok((await rate('after-the-rush', quiet)).score); // the line recovers
});
test("hitting GitHub's limit stops further requests until it resets", async () => {
  mode = 'limited';
  await assert.rejects(rate('late1', quiet), (e: CourtError) => e.code === 'busy' && e.retryIn! > 800);
  const before = calls;
  await assert.rejects(rate('late2', quiet), (e: CourtError) => e.code === 'busy');
  assert.equal(calls, before);
});
test('an older report is shown when GitHub is limited or down', async () => {
  for (const m of ['limited', 'down'] as const) {
    mode = 'ok'; await write('court:closed', 0, 1); await old(`keeper-${m}`);
    mode = m;
    assert.ok((await rate(`keeper-${m}`, quiet)).score);
  }
});
test('a missing user is remembered, so typos cost one call', async () => {
  await assert.rejects(rate('ghost', quiet)); await assert.rejects(rate('ghost', quiet));
  assert.equal(calls, 1);
});
test('opting out deletes the saved report', async () => {
  await old('leaver'); bio = 'dev | no-judge';
  await assert.rejects(rate('leaver', quiet), (e: CourtError) => e.code === 'opted_out');
  assert.equal(await savedRating('leaver'), null);
});
test('if GraphQL breaks, the slower route still gives a report', async () => {
  mode = 'graphql-broken';
  assert.equal((await rate('slow', quiet)).login, 'slow');
});
test('the counter counts each profile once, whatever the capitals', async () => {
  const before = await judgedTotal();
  await rate('Counted', quiet); await rate('counted', quiet);
  await assert.rejects(rate('ghost', quiet));
  assert.equal(await judgedTotal(), before + 1);
});
test('the top three are the best saved reports, and people who opt out leave the list', async () => {
  const r = await rate('base', quiet);
  for (const [login, score] of [['gold', 9.9], ['silver', 9.8], ['bronze', 9.7], ['fourth', 9.6]] as const) {
    await write(`rating:v5:${login}`, { ...r, login, score, judgedAt: new Date(0).toISOString() }, 999); await setBest(`rating:v5:${login}`, score);
  }
  assert.deepEqual((await topRated()).map((p) => p.login), ['gold', 'silver', 'bronze']);
  bio = 'no-judge';
  await assert.rejects(rate('gold', quiet));
  assert.deepEqual((await topRated()).map((p) => p.login), ['silver', 'bronze', 'fourth']);
});
