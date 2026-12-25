import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ReleasePageClient } from './ReleasePageClient';
import { load } from './load';
import { releasePreview, releasePreviewLine } from '@/lib/link-preview-pages';
import { songLinkMetadata } from '@/lib/link-preview';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ artist: string; release: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { artist, release } = await params;
  const page = await load(artist, release);
  if (!page) return { title: 'Not available', robots: { index: false, follow: false } };
  return songLinkMetadata({
    song: releasePreview(page),
    description: releasePreviewLine(page),
    path: `/m/${artist.toLowerCase()}/${release.toLowerCase()}`,
  });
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
