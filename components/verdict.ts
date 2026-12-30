/** The word on the stamp. Shared by the page and the share card so they can never disagree. */
export type Verdict = { lines: string[]; tone: 'green' | 'ink' | 'red' };
export function verdictFor(score: number | null): Verdict {
  if (score === null) return { lines: ['CASE', 'DISMISSED'], tone: 'ink' };
  if (score >= 6.5) return { lines: ['ACQUITTED'], tone: 'green' };
  if (score >= 3.5) return { lines: ['ON', 'PROBATION'], tone: 'ink' };
  return { lines: ['GUILTY', 'AS CHARGED'], tone: 'red' };
}
