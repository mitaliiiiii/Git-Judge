export type RepoLite = {
  name: string; fork: boolean; size: number; stars: number; forks: number; language: string | null;
  description: string | null; homepage: string | null; hasPages: boolean; license: boolean;
  createdAt: string; pushedAt: string;
};
export type RepoDeep = RepoLite & {
  files: { path: string; size: number }[];
  /** Contents of a few files: README, manifests, one CI workflow and some source. */
  samples: { path: string; text: string }[];
  commits: { message: string; date: string }[];
  releases: number;
};
export type Day = { date: string; level: number };
export type OutsidePR = { repo: string; title: string; url: string; stars: number | null; lines: number | null; files: number | null };
export type Evidence = {
  login: string; name: string | null; avatar: string; bio: string | null; blog: string | null; createdAt: string;
  repos: RepoLite[]; top: RepoDeep[]; days: Day[];
  /** Pinned repo count, or null when it couldn't be read. */
  pinned: number | null;
  /** Merged PRs into repos the user doesn't own. `sample` holds the newest ones. */
  outside: { total: number; sample: OutsidePR[] };
  totalPRs: number; reviews: number; issues: number;
};
export type Note = { text: string; url?: string };
export type Category = { id: string; label: string; score: number; max: number; estimate?: boolean; good: Note[]; bad: Note[] };
export type Rating = {
  login: string; name: string | null; avatar: string; judgedAt: string;
  /** null = not enough public work to judge fairly */
  score: number | null; rank: string; line: string; role: string;
  confidence: { level: 'High' | 'Medium' | 'Low'; why: string };
  extra: { id: string; label: string; score: number; about: string }[];
  categories: Category[]; fixes: { area: string; text: string; gain: number }[];
  flags: Note[]; growth: string | null;
  topRepos: string[];
  /** One digit (0-4) per day from `from` onwards. Compact, because every saved report carries it. */
  heat: { from: string; levels: string };
};
export type StreamEvent = { type: 'step'; text: string } | { type: 'done'; rating: Rating } | { type: 'error'; code: string; message: string; retryIn?: number };
