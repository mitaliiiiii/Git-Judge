import { topRated } from '@/lib/rate';

export const dynamic = 'force-dynamic';

// Vercel's edge keeps the answer for a minute, so a crowd costs almost nothing.
export async function GET() {
  return Response.json({ top: await topRated() }, { headers: { 'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' } });
}
