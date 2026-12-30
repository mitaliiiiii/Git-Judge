import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Trial from '@/components/Trial';
import { savedRating } from '@/lib/rate';
import { cleanUsername } from '@/lib/username';

type Props = { params: Promise<{ username: string }> };
const name = async (p: Props['params']) => cleanUsername(decodeURIComponent((await p).username));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const u = await name(params);
  if (!u) return {};
  const r = await savedRating(u).catch(() => null);
  const title = r?.score != null ? `${r.login} got ${r.score.toFixed(1)}/10: ${r.rank}` : `${r?.login ?? u} on trial`;
  const description = r?.score != null ? `${r.line} See the full report, or get your own GitHub judged. No login.` : 'A pixel owl judges GitHub profiles out of 10, with reasons. No login.';
  const images = [{ url: `/api/card/${u}?on=${r?.judgedAt.slice(0, 10) ?? 'pending'}`, width: 1200, height: 630, alt: title }];
  return { title, description, openGraph: { title, description, images, type: 'website' }, twitter: { card: 'summary_large_image', title, description, images } };
}
export default async function Page({ params }: Props) {
  const u = await name(params);
  if (!u) notFound();
  return <Trial key={u} username={u} />;
}
