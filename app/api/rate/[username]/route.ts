import { CourtError } from '@/lib/github';
import { cachedRating, rate } from '@/lib/rate';
import { allow } from '@/lib/store';
import type { StreamEvent } from '@/lib/types';
import { cleanUsername } from '@/lib/username';

export const maxDuration = 60;

// Streams one JSON object per line, so the page can show what is really being checked.
export async function GET(req: Request, { params }: { params: Promise<{ username: string }> }) {
  const username = cleanUsername((await params).username);
  const enc = new TextEncoder();
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  const body = new ReadableStream({
    async start(ctl) {
      let open = true;
      const send = (e: StreamEvent) => { if (open) try { ctl.enqueue(enc.encode(JSON.stringify(e) + '\n')); } catch { open = false; } };
      try {
        if (!username) throw new CourtError('not_found', "That isn't a valid GitHub username.");
        const hit = await cachedRating(username);
        if (!hit && !(await allow(ip, 8))) throw new CourtError('busy', 'One case at a time! Wait a minute, then try again.');
        send({ type: 'done', rating: hit ?? (await rate(username, (text) => send({ type: 'step', text }))) });
      } catch (e) {
        if (!(e instanceof CourtError)) console.error(e);
        send(e instanceof CourtError ? { type: 'error', code: e.code, message: e.message } : { type: 'error', code: 'upstream', message: 'Something broke on the way to GitHub. Try again in a moment.' });
      }
      open = false;
      try { ctl.close(); } catch { /* the visitor left */ }
    },
  });
  return new Response(body, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } });
}
