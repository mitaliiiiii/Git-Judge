import { judgedTotal } from '@/lib/store';

export const dynamic = 'force-dynamic';

// Vercel's edge answers for 20 seconds at a time, so a crowd causes only a few database reads a minute.
export async function GET() {
  return Response.json({ judged: await judgedTotal() }, { headers: { 'cache-control': 'public, max-age=0, s-maxage=20, stale-while-revalidate=120' } });
}
