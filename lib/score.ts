import type { Category, Evidence, Note, OutsidePR, Rating, RepoLite } from './types';
import { clamp, CORE, DAY, detectRole, inspect } from './inspect';

// Pure function of the evidence: same data in, same score out. Category maximums add up to 100.
const plural = (n: number, w: string) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;
const LAZY = /^(initial commit|first commit|init|update|updates|updated|fix|fixes|fixed|bug ?fix|commit|changes?|wip|test|done|final|new|add|added|minor|\.+|update \S+|create \S+|delete \S+|add files via upload|[\W\d]+)$/i;
const TRIVIAL = /\btypos?\b|spelling|grammar|^bump |^update readme|readme\.md$|\bwhitespace\b|^add my name|broken link/i;
const PRACTICE = /first-contributions?|hacktoberfest|first-pr|hello-world/i;
const WEIGHTS = [0.4, 0.3, 0.2, 0.1];

export const isOriginal = (r: RepoLite, login: string) => !r.fork && r.size > 0 && r.name.toLowerCase() !== login.toLowerCase();
export const countsAsOutside = (repo: string) => !PRACTICE.test(repo);
export const isTrivial = (p: Pick<OutsidePR, 'title' | 'lines'>) => TRIVIAL.test(p.title) || (p.lines !== null && p.lines <= 2);

/** Picks the repos worth a deep look, using only data from the repo list. */
export function pickTop(repos: RepoLite[], login: string, pins: string[] = [], n = 4): RepoLite[] {
  // A pin is the owner saying "judge this one". It beats a similar repo, but not one that is clearly stronger.
  const value = (r: RepoLite) =>
    (pins.includes(r.name) ? 2 : 0) +
    1.5 * Math.log10(r.stars + 1) + (r.description ? 1 : 0) + (r.homepage || r.hasPages ? 1 : 0) + (r.language ? 1 : 0) +
    0.5 * Math.log10(r.size + 1) + 1.5 * clamp((+new Date(r.pushedAt) - +new Date(r.createdAt)) / (90 * DAY));
  return repos.filter((r) => isOriginal(r, login)).sort((a, b) => value(b) - value(a) || a.name.localeCompare(b.name)).slice(0, n);
}

/** How much one merged PR counts: project reach times size of the change. */
export function prWeight(p: OutsidePR): number {
  const reach = p.stars === null ? 0.7 : p.stars < 5 ? 0.3 : 0.6 + 0.35 * Math.log10(p.stars);
  const size = isTrivial(p) ? 0.2 : p.lines === null ? 0.8 : 0.6 + 0.7 * clamp(Math.log10(p.lines + 1) / 2.5);
  return reach * size;
}

/** The biggest gains first, with at most two from one area so the advice isn't all about the same thing. */
function topFixes(all: Rating['fixes']): Rating['fixes'] {
  const used: Record<string, number> = {};
  return all.map((f) => ({ ...f, gain: Math.round(f.gain) / 10 })).filter((f) => f.gain >= 0.1).sort((a, b) => b.gain - a.gain)
    .filter((f) => (used[f.area] = (used[f.area] ?? 0) + 1) <= 2).slice(0, 5);
}

export function rankFor(score: number): [string, string] {
  if (score >= 9) return ['Final boss', 'The court rises for you.'];
  if (score >= 8) return ['Raid boss', 'Deep, proven work that other people rely on.'];
  if (score >= 6.5) return ['Code wizard', 'Strong, provable work. The court is impressed.'];
  if (score >= 5) return ['Solid builder', 'Real projects, real effort. A few gaps left.'];
  if (score >= 3.5) return ['Apprentice', 'Good foundations. Now finish and polish.'];
  if (score >= 2) return ['Side quester', 'Plenty started. Pick one and take it all the way.'];
  return ['New player', 'Everyone starts at level one.'];
}

export function scoreEvidence(e: Evidence, now = new Date()): Rating {
  const gh = `https://github.com/${e.login}`;
  const search = (q: string) => `https://github.com/search?type=pullrequests&q=${encodeURIComponent(q)}`;
  const originals = e.repos.filter((r) => isOriginal(r, e.login));
  const ageYears = Math.max(0.1, (+now - +new Date(e.createdAt)) / (365 * DAY));
  // Repos with no commits linked to this account count half: the work can't be verified as theirs.
  const seen = e.top.map(inspect).map((s) => ({ ...s, value: s.total * (s.linked ? 1 : 0.5) })).sort((a, b) => b.value - a.value);
  const n = seen.length;
  const weigh = (f: (s: (typeof seen)[number]) => number) => seen.reduce((t, s, i) => t + f(s) * WEIGHTS[i], 0);
  const role = detectRole(seen, originals);
  const cats: Category[] = [];
  const fixes: Rating['fixes'] = [];
  const add = (id: string, label: string, max: number, score: number, good: Note[], bad: Note[], estimate = false) => {
    const c = { id, label, max, estimate, score: Math.round(clamp(score / max) * max * 10) / 10, good, bad };
    cats.push(c);
    return c.score / max;
  };
  const file = (s: (typeof seen)[number], path: string) => `${gh}/${s.repo.name}/blob/HEAD/${path.split('/').map(encodeURIComponent).join('/')}`;

  // 1. Project quality (25)
  let good: Note[] = [], bad: Note[] = [];
  if (n) {
    const best = seen[0];
    good.push({ text: `Strongest repo: ${best.repo.name}`, url: `${gh}/${best.repo.name}` });
    const count = (f: (s: (typeof seen)[number]) => boolean, yes: string, no: string) => { const k = seen.filter(f).length; (k ? good : bad).push({ text: k ? `${k} of ${n} top repos ${yes}` : no }); };
    count((s) => s.c.readme.part >= 0.85, 'have a detailed README', 'No detailed README in the top repos');
    count((s) => s.usable, 'have a demo, release or install steps', 'No demo, release or install steps in the top repos');
    count((s) => s.repo.releases > 0, 'have published releases', 'No published releases in the top repos');
    seen.filter((s) => !s.linked).forEach((s) => bad.push({ text: `${s.repo.name} counts half: none of its commits are linked to this account`, url: `${gh}/${s.repo.name}/commits` }));
  } else bad.push({ text: 'No original public repos to inspect' });
  const projects = add('projects', 'Project quality', 25, 25 * weigh((s) => s.value), good, bad);
  seen.forEach((s, i) => Object.values(s.c).forEach((c) => c.fix && c.part < 0.95 && fixes.push({ area: 'Project quality', text: c.fix, gain: 25 * WEIGHTS[i] * c.max * (1 - c.part) })));

  // 2. Engineering practices (20): messages 6, PRs 4, reviews 3, issues 2, CI 3, code quality 2
  good = []; bad = [];
  const msgs = e.top.flatMap((r) => r.commits.map((c) => c.message.split('\n')[0].trim()));
  const share = msgs.length ? msgs.filter((m) => m.length >= 10 && !LAZY.test(m)).length / msgs.length : 0;
  const volume = clamp(msgs.length / 15); // a handful of commits can't earn full marks
  const log = (v: number, full: number) => clamp(Math.log10(v + 1) / Math.log10(full + 1));
  const teamwork = 4 * log(e.totalPRs, 30) + 3 * log(e.reviews, 20) + 2 * log(e.issues, 15);
  const quality = weigh((s) => s.quality);
  if (msgs.length) (share >= 0.6 ? good : bad).push({ text: `${Math.round(share * 100)}% of ${msgs.length} sampled commit messages say what changed` });
  else bad.push({ text: 'No commits linked to this account in the top repos' });
  (e.totalPRs >= 5 ? good : bad).push({ text: `${plural(e.totalPRs, 'pull request')} opened`, url: search(`type:pr author:${e.login}`) });
  (e.reviews >= 3 ? good : bad).push({ text: `${plural(e.reviews, 'pull request')} reviewed for others`, url: search(`type:pr reviewed-by:${e.login} -author:${e.login}`) });
  const ci = seen.filter((s) => s.ciPath);
  (ci.length ? good : bad).push(ci.length ? { text: `${ci.length} of ${n} top repos use CI`, url: file(ci[0], ci[0].ciPath!) } : { text: 'No CI in the top repos' });
  const env = seen.find((s) => s.envFile);
  if (env) bad.push({ text: `An environment file is committed in ${env.repo.name}. Check it for secrets`, url: file(env, env.envFile!) });
  const practices = add('practices', 'Engineering practices', 20, 6 * share * volume + teamwork + 3 * weigh((s) => (s.ciPath ? 1 : 0)) + 2 * quality - (env ? 1 : 0), good, bad);
  if (msgs.length && share < 0.8) fixes.push({ area: 'Engineering practices', text: 'Write commit messages that say what changed and why', gain: 6 * (0.9 - share) * volume });
  seen.forEach((s, i) => !s.ciPath && fixes.push({ area: 'Engineering practices', text: `Run checks automatically on ${s.repo.name} with GitHub Actions`, gain: 3 * WEIGHTS[i] + (s.testPath ? WEIGHTS[i] : 0) }));

  // 3. External validation (15): merged PRs 11, community 4. Stars alone can't carry it.
  good = []; bad = [];
  const real = e.outside.sample.filter((p) => countsAsOutside(p.repo));
  const merged = e.outside.sample.length ? Math.round((e.outside.total * real.length) / e.outside.sample.length) : 0;
  const reach = real.length ? (real.reduce((t, p) => t + prWeight(p), 0) / real.length) * merged : 0;
  const stars = originals.reduce((t, r) => t + r.stars, 0), forks = originals.reduce((t, r) => t + r.forks, 0);
  if (merged) {
    good.push({ text: `${plural(merged, 'pull request')} merged into other people's repos`, url: search(`type:pr is:merged author:${e.login} -user:${e.login}`) });
    const best = [...real].sort((a, b) => prWeight(b) - prWeight(a))[0];
    if (!isTrivial(best) && best.stars !== null) good.push({ text: `Standout: "${best.title.slice(0, 80)}" in ${best.repo} (${plural(best.stars, 'star')}${best.lines !== null ? `, ${plural(best.lines, 'line')} changed` : ''})`, url: best.url });
    const small = real.filter(isTrivial).length;
    if (small) bad.push({ text: `${small} of ${real.length} recent merges are small fixes such as typos, so they count less` });
  } else bad.push({ text: "No pull requests merged into other people's repos yet" });
  (stars + forks >= 10 ? good : bad).push({ text: `${plural(stars, 'star')} and ${plural(forks, 'fork')} on original repos` });
  const prPart = 1 - Math.exp(-reach / 10);
  const outside = add('outside', 'External validation', 15, 11 * prPart + 4 * clamp(Math.log10(stars + 2 * forks + 1) / 3), good, bad);
  if (merged < 5) fixes.push({ area: 'External validation', text: 'Get one real code change merged into an established project you use', gain: 11 * (Math.exp(-reach / 10) - Math.exp(-(reach + 2) / 10)) });

  // 4. Consistency (15): weeks 7, months 3, years 3, maintenance 2. Targets shrink for new accounts.
  good = []; bad = [];
  const active = e.days.filter((d) => d.level > 0);
  const weeks = Math.min(52, new Set(active.map((d) => Math.floor(+new Date(d.date) / DAY / 7))).size);
  const months = Math.min(12, new Set(active.map((d) => d.date.slice(0, 7))).size);
  const span = originals.length ? (Math.max(...originals.map((r) => +new Date(r.pushedAt))) - Math.min(...originals.map((r) => +new Date(r.createdAt)))) / (365 * DAY) : 0;
  const maintained = originals.filter((r) => +new Date(r.pushedAt) - +new Date(r.createdAt) >= 90 * DAY);
  const weekGoal = 40 * Math.max(0.2, clamp(ageYears)), monthGoal = 11 * Math.max(0.2, clamp(ageYears)), yearGoal = Math.max(0.5, Math.min(3, ageYears * 0.8));
  (weeks >= weekGoal / 2 ? good : bad).push({ text: `Active in ${weeks} of the last 52 weeks, across ${plural(months, 'month')}` });
  if (ageYears < 1) good.push({ text: 'New account, so the targets are scaled down' });
  (maintained.length ? good : bad).push({ text: `${plural(maintained.length, 'project')} still being updated 3+ months after starting` });
  const consistency = add('consistency', 'Consistency', 15, 7 * clamp(weeks / weekGoal) + 3 * clamp(months / monthGoal) + 3 * clamp(span / yearGoal) + 2 * clamp(maintained.length / 3), good, bad);
  if (weeks < weekGoal * 0.8) fixes.push({ area: 'Consistency', text: 'Work in smaller, regular steps: ten more active weeks', gain: 7 * (clamp((weeks + 10) / weekGoal) - weeks / weekGoal) });

  // 5. Technical depth (15): topics 10, size of the biggest codebase with history 3, code quality 2
  good = []; bad = [];
  const core = CORE[role];
  // A topic is worth its best repo, plus a little if a second repo confirms it.
  const topics = [...new Set(seen.flatMap((s) => s.topics))].map((name) => {
    const by = [...seen].sort((a, b) => (b.strength[name] ?? 0) - (a.strength[name] ?? 0));
    return { name, repo: by[0].repo.name, value: Math.min(1, (by[0].strength[name] ?? 0) + 0.3 * (by[1]?.strength[name] ?? 0)) };
  }).sort((a, b) => b.value - a.value);
  const topicScore = topics.reduce((t, x) => t + x.value * (core.includes(x.name) ? 1.25 : 1), 0);
  const TOPIC_GOAL = 3.5;
  const sampled = seen.reduce((t, s) => t + s.sampled, 0);
  const strong = topics.filter((t) => t.value >= 0.4), light = topics.filter((t) => t.value < 0.4);
  strong.forEach((t) => good.push({ text: `${t.name}: ${t.value >= 0.65 ? 'strong' : 'solid'} evidence in ${t.repo}`, url: `${gh}/${t.repo}` }));
  if (light.length) bad.push({ text: `Only light evidence of: ${light.map((t) => (t.name === 'APIs' ? t.name : t.name.toLowerCase())).join(', ')}` });
  if (!topics.length) bad.push({ text: 'No clear signs of databases, APIs, concurrency, security or similar work' });
  const missing = core.filter((t) => !topics.some((x) => x.name === t));
  if (missing.length) bad.push({ text: `Not seen for a ${role} profile: ${missing.join(', ').toLowerCase().replace('apis', 'APIs')}` });
  if (sampled) (quality >= 0.55 ? good : bad).push({ text: `Code organisation and readability: ${Math.round(quality * 100)}%, from ${plural(sampled, 'sampled file')}` });
  const biggest = Math.max(0, ...seen.map((s) => log(s.codeCount, 150) * (0.3 + 0.7 * log(s.repo.commits.length, 50))));
  const depth = add('depth', 'Technical depth', 15, 10 * clamp(topicScore / TOPIC_GOAL) + 3 * biggest + 2 * quality, good, bad, true);
  if (topicScore < TOPIC_GOAL) {
    const weak = missing[0] ?? light.find((t) => core.includes(t.name))?.name ?? light[0]?.name;
    if (weak) fixes.push({ area: 'Technical depth', text: `Go deeper on ${weak === 'APIs' ? 'API design' : weak.toLowerCase()} in one project, over many small commits`, gain: 10 * (clamp((topicScore + 0.5) / TOPIC_GOAL) - topicScore / TOPIC_GOAL) });
  }

  // 6. Profile (5)
  const items: [boolean, string, string][] = [
    [!!e.name, 'name', 'Add your name to your profile'], [!!e.bio, 'bio', 'Write a one-line bio'], [!!e.blog, 'link', 'Add a portfolio or professional link to your profile'],
    [e.repos.some((r) => r.name.toLowerCase() === e.login.toLowerCase() && !r.fork), 'profile README', `Create a profile README (a repo named ${e.login})`],
    ...(e.pinned === null ? [] : [[e.pinned > 0, 'pinned repos', 'Pin your best repos'] as [boolean, string, string]]),
  ];
  const has = items.filter((i) => i[0]), not = items.filter((i) => !i[0]);
  add('profile', 'Profile quality', 5, (5 * has.length) / items.length, has.length ? [{ text: `Has: ${has.map((i) => i[1]).join(', ')}`, url: gh }] : [], not.length ? [{ text: `Missing: ${not.map((i) => i[1]).join(', ')}` }] : []);
  not.forEach((i) => fixes.push({ area: 'Profile quality', text: i[2], gain: 5 / items.length }));

  // 7. Testing and reliability (5): tests 2, amount 1, CI runs them 1, error handling 0.5, releases 0.5
  good = []; bad = [];
  const tested = seen.filter((s) => s.testPath), runs = seen.filter((s) => s.ciRunsTests);
  (tested.length ? good : bad).push(tested.length ? { text: `${tested.length} of ${n} top repos have tests`, url: file(tested[0], tested[0].testPath!) } : { text: 'No tests found in the top repos' });
  (runs.length ? good : bad).push(runs.length ? { text: `CI runs tests in ${runs[0].repo.name}`, url: file(runs[0], runs[0].ciPath!) } : { text: "CI doesn't appear to run tests" });
  const testing = add('testing', 'Testing and reliability', 5, weigh((s) => (s.testPath ? 2 : 0) + clamp(s.testRatio / 0.25) + (s.ciRunsTests ? 1 : 0) + (s.handlesErrors ? 0.5 : 0) + (s.repo.releases ? 0.5 : 0)), good, bad);

  // Things a reader should know. These lower confidence, never the score, because each has innocent explanations.
  const flags: Note[] = [];
  seen.filter((s) => s.burst >= 30).forEach((s) => flags.push({ text: `${s.burst} commits within one hour in ${s.repo.name}. Could be a rebase, an import or a script`, url: `${gh}/${s.repo.name}/commits` }));
  seen.filter((s) => s.linked && s.repo.commits.length <= 2 && s.codeCount >= 15).forEach((s) => flags.push({ text: `${s.repo.name} arrived in ${plural(s.repo.commits.length, 'commit')}, so its history can't be checked`, url: `${gh}/${s.repo.name}/commits` }));
  const names = new Map<string, string[]>();
  originals.forEach((r) => { const k = r.name.toLowerCase().replace(/[-_. ]|copy|final|v?\d+$/g, ''); if (k.length > 3) names.set(k, [...(names.get(k) ?? []), r.name]); });
  [...names.values()].filter((v) => v.length > 1).slice(0, 2).forEach((v) => flags.push({ text: `Possible duplicate projects: ${v.slice(0, 3).join(', ')}` }));

  // Growth: does the newest inspected repo use better practices than the oldest?
  let growth: string | null = null;
  const byAge = [...seen].sort((a, b) => a.repo.createdAt.localeCompare(b.repo.createdAt));
  if (n >= 2 && +new Date(byAge[n - 1].repo.createdAt) - +new Date(byAge[0].repo.createdAt) >= 180 * DAY) {
    const [a, b] = [byAge[0], byAge[n - 1]], d = b.total - a.total;
    growth = `${d > 0.08 ? 'Levelling up' : d < -0.08 ? 'The older project is the more polished one' : 'Steady'}: ${a.repo.name} (${a.repo.createdAt.slice(0, 4)}) scores ${Math.round(a.total * 100)}% on project quality, ${b.repo.name} (${b.repo.createdAt.slice(0, 4)}) scores ${Math.round(b.total * 100)}%.`;
  }

  const enough = originals.length >= 2 || merged >= 1 || (originals.length === 1 && active.length >= 10);
  const score = enough ? Math.round(cats.reduce((s, c) => s + c.score, 0)) / 10 : null;
  const [rank, line] = score === null ? ['Case dismissed', "There isn't enough public work here to judge fairly. Private work doesn't show up."] : rankFor(score);

  let level = msgs.length >= 60 && n >= 3 && sampled >= 6 ? 2 : msgs.length >= 15 && n >= 2 ? 1 : 0;
  if (flags.length >= 2) level = Math.max(0, level - 1);
  const ten = (x: number) => Math.round(x * 100) / 10;
  return {
    login: e.login, name: e.name, avatar: e.avatar, judgedAt: now.toISOString(), score, rank, line, role,
    confidence: { level: (['Low', 'Medium', 'High'] as const)[level], why: `Based on ${plural(n, 'repo')}, ${plural(msgs.length, 'commit')} and ${plural(sampled, 'source file')}. Private work isn't visible.` },
    extra: [
      { id: 'builder', label: 'Builder', score: ten(0.6 * projects + 0.25 * consistency + 0.15 * testing), about: 'Builds and maintains original projects' },
      { id: 'collaborator', label: 'Collaborator', score: ten(0.6 * prPart + (0.4 * teamwork) / 9), about: 'Contributes to projects with other people' },
      { id: 'engineer', label: 'Engineer', score: ten(0.45 * depth + 0.4 * practices + 0.15 * testing), about: 'Depth, code quality and practices' },
    ],
    categories: cats, flags, growth,
    fixes: topFixes(fixes),
    topRepos: seen.map((s) => s.repo.name), heat: { from: e.days[0]?.date ?? '', levels: e.days.map((d) => d.level).join('') },
  };
}
