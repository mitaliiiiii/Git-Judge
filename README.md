# Commit & Punishment

Type a GitHub username and a pixel owl judges it out of 10, with reasons. No login.

Green squares are easy to fake, so this looks at finished projects, code other people accepted, and work kept up over time.

## Scoring

| Category | Points | Main signals |
|---|---:|---|
| Project quality | 25 | Best 4 original repos: README, structure, demo, docs, releases, tests |
| Engineering practices | 20 | Clear commits, pull requests, reviews, issues, CI, code quality |
| External validation | 15 | Merged PRs in other people's repos, weighted by size and reach; stars and forks (max 4) |
| Consistency | 15 | Active weeks and months, maintained projects; never commit counts |
| Technical depth | 15 | Signs of algorithms, architecture, databases, APIs, concurrency, security (estimate) |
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

Without a token GitHub allows 60 requests an hour, enough for about 3 new profiles. With one it allows 5,000, or roughly 250. The token needs no scopes.

| Command | What it does |
|---|---|
| `npm test` | Tests for the scoring rules |
| `npm run calibrate -- name1 name2` | Prints full scores in the terminal and caches GitHub's answers |
| `npm run build` | Production build |

## How it fits together

- `lib/github.ts` collects public evidence.
- `lib/inspect.ts` reads signals from each repo.
- `lib/score.ts` turns evidence into a score. It is a pure function: same data, same score.
- `lib/store.ts` caches results for 24 hours in memory, or in Upstash Redis if configured.
- `components/Courtroom.tsx` draws the whole scene from small pixel maps.

The Press Start 2P font in `assets/` is under the SIL Open Font License. Not affiliated with GitHub.
