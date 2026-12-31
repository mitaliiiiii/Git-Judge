import assert from 'node:assert/strict';
import test from 'node:test';
import { parsePins } from '../lib/github';
import { countsAsOutside, pickTop, scoreEvidence } from '../lib/score';
import { parseCalendar } from '../lib/github';
import { cleanUsername } from '../lib/username';
import type { Evidence, OutsidePR, RepoDeep, RepoLite } from '../lib/types';

const now = new Date('2026-06-01T00:00:00Z');
const repo = (o: Partial<RepoLite> = {}): RepoLite => ({ name: 'app', fork: false, size: 100, stars: 0, forks: 0, language: 'Go', description: null, homepage: null, hasPages: false, license: false, createdAt: '2025-01-01', pushedAt: '2025-06-01', ...o });
const ev = (o: Partial<Evidence> = {}): Evidence => ({ login: 'sam', name: null, avatar: '', bio: null, blog: null, createdAt: '2024-01-01', repos: [], top: [], days: [], pinned: null, outside: { total: 0, sample: [] }, totalPRs: 0, reviews: 0, issues: 0, ...o });
const pr = (o: Partial<OutsidePR> = {}): OutsidePR => ({ repo: 'a/b', title: 'Add retry support to client', url: '', stars: 500, lines: 200, files: 4, ...o });
const deep = (o: Partial<RepoDeep> = {}): RepoDeep => ({ ...repo(), files: [], samples: [], commits: [], releases: 0, ...o });
const cat = (e: Evidence, id: string) => scoreEvidence(e, now).categories.find((c) => c.id === id)!.score;

test('category maximums add up to 100', () => assert.equal(scoreEvidence(ev(), now).categories.reduce((s, c) => s + c.max, 0), 100));
test('an empty profile gets no score instead of a low one', () => assert.equal(scoreEvidence(ev(), now).score, null));
test('forks, empty repos and the profile repo are not inspected', () =>
  assert.deepEqual(pickTop([repo({ name: 'a', fork: true }), repo({ name: 'b', size: 0 }), repo({ name: 'Sam' }), repo({ name: 'real' })], 'sam').map((r) => r.name), ['real']));
test('a very busy day counts the same as a quiet active day', () => {
  const day = (level: number) => cat(ev({ days: [{ date: '2026-05-01', level }] }), 'consistency');
  assert.equal(day(4), day(1));
});
test('practice repos do not count as outside validation', () => {
  assert.equal(countsAsOutside('firstcontributions/first-contributions'), false);
  assert.equal(cat(ev({ outside: { total: 5, sample: Array(5).fill(pr({ repo: 'x/first-contributions', stars: 9000 })) } }), 'outside'), 0);
});
test('merges into big projects are worth more than into tiny ones', () => {
  const f = (stars: number) => cat(ev({ outside: { total: 3, sample: Array(3).fill(pr({ stars })) } }), 'outside');
  assert.ok(f(10_000) > f(1) * 2);
});
test('lazy commit messages score lower', () => {
  const f = (message: string) => cat(ev({ top: [deep({ commits: Array(20).fill({ message, date: '' }) })] }), 'practices');
  assert.ok(f('Handle expired login tokens') - f('update') > 5);
});
test('usernames are cleaned and checked', () => {
  assert.equal(cleanUsername(' @octocat '), 'octocat');
  assert.equal(cleanUsername('https://github.com/octocat?tab=repositories'), 'octocat');
  for (const bad of ['', 'a--b', '-a', 'a b', '../etc', 'x'.repeat(40)]) assert.equal(cleanUsername(bad), null);
});
test('the heatmap page is parsed in date order', () =>
  assert.deepEqual(parseCalendar('<td data-date="2026-01-08" data-level="2"></td><td class="x" data-level="0" data-date="2026-01-01"></td>'), [{ date: '2026-01-01', level: 0 }, { date: '2026-01-08', level: 2 }]));
test('typo fixes are worth much less than real changes', () => {
  const f = (o: Partial<OutsidePR>) => cat(ev({ outside: { total: 3, sample: Array(3).fill(pr(o)) } }), 'outside');
  assert.ok(f({}) > f({ title: 'Fix typo in docs', lines: 2 }) * 3);
});
test('stars alone cannot earn more than 4 of 15 validation points', () =>
  assert.equal(cat(ev({ repos: [repo({ stars: 900_000 })] }), 'outside'), 4));
test('repos without commits by this account count half', () => {
  const files = [{ path: 'main.go', size: 900 }, { path: 'README.md', size: 3000 }];
  const f = (commits: RepoDeep['commits']) => cat(ev({ top: [deep({ files, commits })] }), 'projects');
  assert.ok(Math.abs(f([]) * 2 - f([{ message: 'Add parser', date: '2025-02-01' }])) <= 0.15);
});
test('suspicious patterns are reported without changing the score', () => {
  const run = (gap: number) => scoreEvidence(ev({ repos: [repo(), repo({ name: 'other' })], top: [deep({ commits: Array.from({ length: 50 }, (_, i) => ({ message: 'Add feature number ' + i, date: new Date(1.75e12 + i * gap).toISOString() })) })] }), now);
  assert.equal(run(1000).flags.length, 1);
  assert.equal(run(9e7).flags.length, 0);
  assert.equal(run(1000).score, run(9e7).score);
});
test('unknown pinned repos never cost points', () => {
  const full = { name: 'S', bio: 'b', blog: 'x', repos: [repo({ name: 'sam' })] };
  assert.equal(cat(ev({ ...full, pinned: null }), 'profile'), 5);
  assert.equal(cat(ev({ ...full, pinned: 0 }), 'profile'), 4);
});
test('technical depth rewards history and variety, not one keyword or a one-shot upload', () => {
  const files = [...Array.from({ length: 30 }, (_, i) => ({ path: `src/m${i}/a.go`, size: 900 })), { path: 'migrations/1.sql', size: 90 }];
  const f = (text: string, n: number) => cat(ev({ top: [deep({ files, samples: [{ path: 'src/m0/a.go', text }], commits: Array.from({ length: n }, (_, i) => ({ message: 'Add part ' + i, date: '2025-02-01' })) })] }), 'depth');
  const rich = 'postgres mysql prisma knex mutex semaphore atomic pthread_create bcrypt jwt csrf oauth2';
  assert.ok(f(rich, 50) > f(rich, 1) + 4);
  assert.ok(f(rich, 50) > f('postgres '.repeat(50), 50) + 4);
});

test('improvement tips cover different areas', () => {
  const repos = ['one', 'two', 'three', 'four'].map((name) => repo({ name }));
  const { fixes } = scoreEvidence(ev({ repos, top: repos.map((r) => deep(r)) }), now);
  const areas = fixes.map((f) => f.area);
  assert.ok(new Set(areas).size >= 3);
  assert.ok(areas.every((a) => areas.filter((b) => b === a).length <= 2));
});

test('a pinned repo beats a similar one, but not a clearly stronger one', () => {
  const repos = [repo({ name: 'a' }), repo({ name: 'b' }), repo({ name: 'c' }), repo({ name: 'famous', stars: 5000 }), repo({ name: 'pinned' })];
  assert.ok(!pickTop(repos, 'sam').some((r) => r.name === 'pinned'));
  const picked = pickTop(repos, 'sam', ['pinned']).map((r) => r.name);
  assert.deepEqual(picked.slice(0, 2), ['famous', 'pinned']);
  assert.ok(!pickTop([repo({ name: 'mine', fork: true })], 'sam', ['mine']).length, 'pinning a fork does not make it original');
});
test('only real pins are read from a profile page', () => {
  const box = (href: string) => `<div class="pinned-item-list-item-content"><a href="${href}">x</a></div>`;
  const page = (title: string) => `<div class="js-pinned-items-reorder-container"><h2> ${title} <span></span></h2>${box('/Sam/app')}${box('/other/lib')}</div>`;
  assert.deepEqual(parsePins(page('Pinned'), 'sam'), { count: 2, names: ['app'] });
  assert.deepEqual(parsePins(page('Popular repositories'), 'sam'), { count: 0, names: [] });
  assert.equal(parsePins('', 'sam'), null);
});
