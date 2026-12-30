import type { RepoDeep, RepoLite } from './types';

// Reads signals out of one repo. Everything here is a heuristic over file names and a few sampled files.
export const clamp = (n: number) => Math.max(0, Math.min(1, n));
export const DAY = 86_400_000;
const SKIP = /(^|\/)(node_modules|vendor|third_party|dist|build|out|\.next|venv|\.venv|site-packages|__pycache__)\/|\.min\.|\.d\.ts$|(^|\/)(package-lock|yarn\.lock)/;
const CODE = /\.(js|jsx|ts|tsx|mjs|cjs|py|java|kt|go|rs|c|cc|cpp|h|hpp|cs|rb|php|swift|dart|scala|ex|exs|hs|lua|sh|vue|svelte|astro|ipynb|r|jl|zig|sol|el|clj|ml|m)$/i;
const MARKUP = /\.(html|css|scss|sql)$/i;
const TEST = /(^|\/)(tests?|__tests__|specs?|e2e|selftests)\/|(\.|_|-)(test|spec)\.[a-z]+$|(^|\/)test[_-][^/]+\.[a-z]+$|(^|\/)test\.[a-z]+$|Tests?\.(java|kt|cs|swift)$/;
const WORKFLOW = /^\.github\/workflows\/.+\.ya?ml$/;
const CI = /^\.github\/workflows\/.+\.ya?ml$|^\.travis\.yml$|^\.circleci\/|^\.gitlab-ci\.yml$|^azure-pipelines\.yml$|^Jenkinsfile$/;
const README = /^(\.github\/|docs\/)?readme(\.\w+)?$/i;
const MANIFEST = /(^|\/)(package\.json|requirements\.txt|pyproject\.toml|go\.mod|pom\.xml|build\.gradle(\.kts)?|Cargo\.toml|Gemfile|composer\.json|pubspec\.yaml|environment\.ya?ml)$/;

/** Which files are worth downloading: README, two manifests, a CI workflow and four source files from different folders. */
export function pickSamples(files: { path: string; size: number }[]): string[] {
  const ok = files.filter((f) => !SKIP.test(f.path) && f.size < 80_000);
  const depth = (p: string) => p.split('/').length;
  const flows = ok.filter((f) => WORKFLOW.test(f.path)).sort((a, b) => Number(/test|ci/i.test(b.path)) - Number(/test|ci/i.test(a.path)));
  const src = ok.filter((f) => CODE.test(f.path) && !/\.ipynb$/.test(f.path) && !TEST.test(f.path) && !/config\.|\.config/.test(f.path) && f.size > 400).sort((a, b) => b.size - a.size);
  const picked: string[] = [], dirs = new Set<string>();
  for (const f of src) { const d = f.path.replace(/[^/]*$/, ''); if (!dirs.has(d) && picked.length < 4) { dirs.add(d); picked.push(f.path); } }
  for (const f of src) if (picked.length < 4 && !picked.includes(f.path)) picked.push(f.path);
  return [
    ...ok.filter((f) => README.test(f.path)).slice(0, 1).map((f) => f.path),
    ...ok.filter((f) => MANIFEST.test(f.path)).sort((a, b) => depth(a.path) - depth(b.path)).slice(0, 2).map((f) => f.path),
    ...flows.slice(0, 1).map((f) => f.path), ...picked,
  ];
}

// Each topic needs a matching path, or matches in the sampled code and manifests.
const TOPICS: [string, RegExp | null, RegExp][] = [
  ['Algorithms', /(^|\/)(algorithms?|solver|compiler|parser|lexer)(\/|\.)/i, /\b(heapq|priority.?queue|binary.?search|dijkstra|topological|memoiz\w*|backtrack\w*|breadth.first|depth.first|rbtree|btree|hash.?table|recursi\w+)\b/gi],
  ['Architecture', /(^|\/)(docker-compose[^/]*|Dockerfile|k8s|kubernetes|helm|terraform|microservices?|packages\/[^/]+\/package\.json|internal\/)/i, /\b(kafka|rabbitmq|amqp|celery|bullmq|grpc|event.?bus|dependency.?injection|message.?queue)\b/gi],
  ['Databases', /(^|\/)(migrations?|prisma|schema\.sql|schema\.prisma)(\/|$)|\.sql$/i, /\b(postgres\w*|mysql\w*|mongoose|mongodb|sqlalchemy|sqlite3?|prisma|typeorm|sequelize|knex|jpa|hibernate|CREATE TABLE|supabase)\b/gi],
  ['APIs', /(^|\/)(routes?|controllers?|endpoints?|api)\//i, /\b(express|fastapi|flask|django|graphql|RestController|HandleFunc|gin-gonic|nestjs|actix|axum|openapi|swagger)\b|\brouter\.(get|post|put|delete)\b/gi],
  ['Concurrency', null, /\bgo func\b|\b(mutex\w*|spin_?lock\w*|semaphore|threading|asyncio|ThreadPool\w*|ExecutorService|synchronized|pthread\w*|tokio|WebWorker|worker_threads|Promise\.all\w*|coroutine\w*|atomic\w*|goroutine\w*)\b/gi],
  ['Security', /(^|\/)(auth|security|SECURITY\.md)(\/|\.|$)/i, /\b(bcrypt\w*|argon2|jsonwebtoken|jwt|helmet|csrf|oauth2?|sanitiz\w*|encrypt\w*|rate.?limit\w*|permissions?)\b/gi],
  ['Performance', /(^|\/)(bench(marks?)?|perf)(\/|\.)/i, /\b(redis|lru\w*|cach(e|ed|ing)|benchmark\w*|profil(er|ing)|vectoriz\w*|simd|debounce\w*|useMemo|lazy.?load\w*|throughput)\b/gi],
  ['Machine learning', /\.ipynb$|(^|\/)(models?|training)\/.*\.py$/i, /\b(torch|pytorch|tensorflow|keras|scikit-learn|sklearn|transformers|xgboost|langchain|huggingface|embeddings?)\b/gi],
  ['Interfaces', /(^|\/)(components|screens|views|widgets)\//i, /\baria-\w+|\b(useReducer|redux|zustand|framer-motion|storybook|tailwindcss|react-router\w*|SwiftUI|Jetpack|Composable)\b/gi],
];

export type Check = { part: number; max: number; fix: string };
export function inspect(r: RepoDeep) {
  const files = r.files.filter((f) => !SKIP.test(f.path));
  const has = (re: RegExp) => files.find((f) => re.test(f.path));
  const text = (re: RegExp) => r.samples.find((s) => re.test(s.path))?.text ?? '';
  const readme = text(README), readmeSize = Math.max(readme.length, has(README)?.size ?? 0);
  const codeFiles = files.filter((f) => CODE.test(f.path) && !TEST.test(f.path));
  const markup = files.filter((f) => MARKUP.test(f.path)).length;
  const testFiles = files.filter((f) => TEST.test(f.path) && CODE.test(f.path));
  const src = r.samples.filter((s) => CODE.test(s.path));
  const manifests = r.samples.filter((s) => MANIFEST.test(s.path)).map((s) => s.text).join('\n');
  const body = src.map((s) => s.text).join('\n') + '\n' + manifests;

  // How strongly each topic shows, 0 to 1: matching files, plus the variety of terms (repeating one word adds nothing).
  // Scaled by project size and by commit history, so a big one-shot upload proves less than a project built over time.
  const proof = (0.4 + 0.6 * clamp(Math.log10(codeFiles.length + 1) / Math.log10(41))) * (0.35 + 0.65 * clamp(Math.log10(r.commits.length + 1) / Math.log10(51)));
  const strength: Record<string, number> = {};
  for (const [name, path, words] of TOPICS) {
    const paths = path ? files.filter((f) => path.test(f.path)).length : 0;
    const terms = new Set((body.match(words) ?? []).map((w) => w.toLowerCase())).size;
    const raw = (path ? 0.4 * clamp(paths / 3) : 0) + (path ? 0.6 : 1) * clamp(terms / 4);
    if (raw >= 0.25) strength[name] = raw * proof;
  }
  const topics = Object.keys(strength);

  // Code quality, 0 to 1: file length, line length, structure, linting.
  const lines = src.map((s) => s.text.split('\n'));
  const all = lines.flat();
  const quality = !src.length ? 0 :
    0.3 * clamp(1.4 - lines.reduce((s, l) => s + l.length, 0) / lines.length / 900) +
    0.2 * clamp(1 - (all.filter((l) => l.length > 140).length / all.length) * 12) +
    0.25 * clamp(new Set(codeFiles.map((f) => f.path.replace(/[^/]*$/, ''))).size / 4) +
    0.15 * (has(/(^|\/)(\.?eslint[^/]*|\.prettierrc[^/]*|biome\.json|ruff\.toml|\.flake8|\.golangci[^/]*|rustfmt\.toml|\.clang-format|\.editorconfig|\.pre-commit-config\.yaml|checkstyle\.xml)$/) || /\[tool\.(ruff|black)|"(eslint|xo|prettier)"/.test(manifests) ? 1 : 0) +
    0.1 * clamp(all.filter((l) => /^\s*(\/\/|\/?\*|#(?!include|define|if|end)|""")/.test(l)).length / all.length / 0.05);

  const dates = r.commits.map((c) => +new Date(c.date)).filter(Boolean).sort((a, b) => a - b);
  let burst = 0;
  for (let i = 0, j = 0; i < dates.length; i++) { while (dates[i] - dates[j] > 3_600_000) j++; burst = Math.max(burst, i - j + 1); }

  const test = testFiles[0], ci = has(CI);
  const web = topics.includes('Interfaces') || markup > 0;
  const usable = !!(r.homepage || r.hasPages || r.releases || /npm (i|install) |pip install |go install |cargo (add|install) |brew install /.test(readme));
  const c: Record<string, Check> = {
    readme: { part: 0.7 * clamp(readmeSize / 1500) + 0.15 * (/!\[|<img/i.test(readme) ? 1 : 0) + 0.15 * (/install|usage|getting started|run|setup/i.test(readme) ? 1 : 0), max: 0.24, fix: `Improve the README of ${r.name}: what it does, a screenshot, how to run it` },
    build: { part: clamp(Math.log10(codeFiles.length + markup * 0.5 + 1) / Math.log10(26)), max: 0.22, fix: '' },
    usable: { part: usable ? 1 : 0, max: 0.18, fix: web ? `Deploy ${r.name} and put the link in the repo's About box` : `Publish ${r.name} as a release or package people can install` },
    docs: { part: (r.description ? 0.4 : 0) + (r.license || has(/^(licen[sc]e|copying)/i) ? 0.3 : 0) + (has(/^(docs?|documentation|examples?)\//i) || has(/^(contributing|changelog)/i) ? 0.3 : 0), max: 0.12, fix: `Add a description, license and docs folder to ${r.name}` },
    releases: { part: clamp(r.releases / 2), max: 0.1, fix: `Tag a versioned release of ${r.name}` },
    tests: { part: test ? 1 : 0, max: 0.14, fix: `Add tests to ${r.name}` },
  };
  return {
    repo: r, c, topics, strength, quality, burst, usable, codeCount: codeFiles.length, sampled: src.length, total: Object.values(c).reduce((s, x) => s + x.part * x.max, 0),
    testPath: test?.path, ciPath: ci?.path, testRatio: codeFiles.length ? testFiles.length / codeFiles.length : 0,
    ciRunsTests: !!test && /\b(test|pytest|jest|vitest|check|xo)\b/i.test(text(WORKFLOW)),
    handlesErrors: /\btry\b[\s\S]*\b(catch|except|rescue)\b|if err != nil|\bResult<|\breturn -E[A-Z]+|\bthrow new\b|\braise \w+/.test(src.map((s) => s.text).join('\n')),
    envFile: has(/(^|\/)\.env(\.(local|production|prod))?$/)?.path,
    linked: r.commits.length > 0,
  };
}
export type Inspected = ReturnType<typeof inspect>;

/** The developer's main area, guessed from what the inspected repos contain. */
export function detectRole(seen: Inspected[], repos: RepoLite[]): string {
  const topic = (t: string) => seen.filter((s) => s.topics.includes(t)).length;
  const lang = (...l: string[]) => repos.filter((r) => r.language && l.includes(r.language)).length / Math.max(1, repos.filter((r) => r.language).length);
  if (topic('Machine learning') >= 2 || lang('Jupyter Notebook') >= 0.3) return 'AI / ML';
  if (lang('Swift', 'Kotlin', 'Dart', 'Objective-C') >= 0.4) return 'Mobile';
  if (lang('C', 'C++', 'Rust', 'Zig', 'Assembly') >= 0.4) return 'Systems';
  if (lang('HCL', 'Shell', 'Dockerfile', 'Nix') >= 0.4) return 'DevOps';
  const front = topic('Interfaces'), back = Math.max(topic('APIs'), topic('Databases'));
  if (front && back) return 'Full-stack';
  if (front || lang('HTML', 'CSS', 'Vue', 'Svelte') >= 0.4) return 'Frontend';
  if (back) return 'Backend';
  return 'Generalist';
}
/** Topics that matter most for each role; they count 1.5 times. */
export const CORE: Record<string, string[]> = {
  'AI / ML': ['Machine learning', 'Algorithms', 'Performance'], Mobile: ['Interfaces', 'APIs', 'Performance'], Systems: ['Concurrency', 'Algorithms', 'Performance'],
  DevOps: ['Architecture', 'Security', 'Performance'], 'Full-stack': ['Interfaces', 'APIs', 'Databases'], Frontend: ['Interfaces', 'Performance', 'APIs'],
  Backend: ['APIs', 'Databases', 'Security'], Generalist: [],
};
