import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ReleasePageClient } from './ReleasePageClient';
import { load } from './load';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ artist: string; release: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { artist, release } = await params;
  const page = await load(artist, release);
  if (!page) return { title: 'Not available', robots: { index: false, follow: false } };
  const name = page.artistName ? `${page.title} by ${page.artistName}` : page.title;
  return { title: name, description: `Buy ${name} straight from the artist, or play it on your music app.` };
}

/**
 * A rollout's release page (#1626): buy the song, or play it on any store,
 * from one link. Server-rendered, so it shows before the script arrives.
 */
export default async function ReleasePage({ params }: Props) {
  const { artist, release } = await params;
  const page = await load(artist, release);
  if (!page) notFound();
  return <ReleasePageClient page={page} />;
}
