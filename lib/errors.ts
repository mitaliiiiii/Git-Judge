export type Code = 'not_found' | 'org' | 'opted_out' | 'busy' | 'upstream';
export class CourtError extends Error {
  /** retryIn: seconds until it makes sense to try again. */
  constructor(public code: Code, message: string, public retryIn?: number) { super(message); }
}
