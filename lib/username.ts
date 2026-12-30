/** Accepts "name", "@name" or a github.com profile URL. Returns null if it can't be a GitHub username. */
export function cleanUsername(input: string): string | null {
  const s = input.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
  return /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(s) ? s : null;
}
