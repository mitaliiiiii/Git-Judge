import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Trial from '@/components/Trial';
import { cleanUsername } from '@/lib/username';

type Props = { params: Promise<{ username: string }> };
const name = async (p: Props['params']) => cleanUsername(decodeURIComponent((await p).username));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const u = await name(params);
  if (!u) return {};
  const images = [{ url: `/api/card/${u}`, width: 1200, height: 630 }];
  return { title: `@${u} on trial`, openGraph: { title: `@${u} on trial`, images }, twitter: { card: 'summary_large_image', images } };
}
export default async function Page({ params }: Props) {
  const u = await name(params);
  if (!u) notFound();
  return <Trial key={u} username={u} />;
}
