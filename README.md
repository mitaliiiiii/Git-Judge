# Git-Judge

Type a GitHub username and a pixel owl judges it out of 10, with reasons. No login.

Green squares are easy to fake, so this looks at finished projects, code other people accepted, and work kept up over time.

## Scoring

| Category | Points | Main signals |
|---|---:|---|
| Project quality | 25 | Best 4 original repos: README, structure, demo, docs, releases, tests |
| Engineering practices | 20 | Clear commits, pull requests, reviews, issues, CI, code quality |
| External validation | 15 | Merged PRs in other people's repos, weighted by size and reach; stars and forks (max 4) |
| Consistency | 15 | Active weeks and months, maintained projects; never commit counts |
| Technical depth | 15 | Strength of evidence for algorithms, architecture, databases, APIs, concurrency and security, scaled by project size and commit history (estimate) |
| Profile quality | 5 | Name, bio, link, pinned repos, profile README |
| Testing and reliability | 5 | Tests, CI that runs them, error handling, releases |

Each report also has Builder, Collaborator and Engineer scores, a detected role, a confidence level, links to the evidence, and the changes that would raise the score most.

### Limits

- Only public work is visible. Profiles with too little of it get no score instead of a low one.
- Technical depth and code quality are heuristics over file names and a few sampled files. They are not a code review.
- Unusual patterns, such as many commits in an hour, lower the confidence and never the score.
- Anyone can opt out by putting `no-judge` in their GitHub bio.

## Run it

Needs Node 20.9 or newer.

```sh
npm install
cp .env.example .env.local   # then add your GitHub token
npm run dev
```

Without a token GitHub allows 60 requests an hour, enough for about 3 new profiles. With one, a profile takes two GraphQL queries and up to four REST calls, so the ceiling is roughly 1,000 new profiles an hour. The token needs no scopes.

| Command | What it does |
|---|---|
| `npm test` | Tests for the scoring rules |
| `npm run calibrate -- name1 name2` | Prints full scores in the terminal and caches GitHub's answers |
| `npm run build` | Production build |

## Put it online

Import the repo in Vercel and set these environment variables, then redeploy:

| Variable | Needed? |
|---|---|
| `GITHUB_TOKEN` | Yes |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL`, `KV_REST_API_TOKEN`) | Yes for real traffic: servers share reports and limits through it |
| `NEXT_PUBLIC_SITE_URL` | If you use your own domain |
| `NEXT_PUBLIC_COFFEE_URL` | Optional; another page for the coffee button, or `off` to hide it |

Reports are reused for 24 hours and kept for 30 days, so shared links keep their preview and there is something to show if GitHub is down.

## How it fits together

- `lib/github.ts` collects public evidence.
- `lib/inspect.ts` reads signals from each repo.
- `lib/score.ts` turns evidence into a score. It is a pure function: same data, same score.
- `lib/rate.ts` handles crowds: one run per profile, 8 at a time, a waiting line, and a pause when GitHub's limit is reached.
- `lib/store.ts` keeps reports in Upstash Redis, or in memory if Redis is missing or down.
- `components/pixels.ts` holds the owl judge as small pixel maps, shared by the page and the share card.
- `components/engine.ts` builds those pixel maps out of 3D blocks with three.js; `components/Voxel.tsx` puts one on the page. It loads after the page, sleeps when nothing moves, and falls back to flat pixels without WebGL.
- `components/Toggle.tsx` is the spring switch used by the night mode and the what-if score in `components/Level.tsx`.
- `components/verdict.ts` picks the stamp from the score, for both the page and the share card.
- `components/Trial.tsx` shows the verdict; `components/Share.tsx` writes the post and makes the image.

The Geist font in `assets/` is under the SIL Open Font License. Not affiliated with GitHub.
