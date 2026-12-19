import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ReleasePageClient } from './ReleasePageClient';
import { createServiceClient } from '@/lib/feedback/server';
import { loadReleasePage, type ReleasePageData } from '@/lib/release-page-server';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ artist: string; release: string }> };

// The website forwards urganize.co/<artist>/<release> here. Lower-cased so a
// link typed with capitals still opens.
async function load(params: Props['params']): Promise<ReleasePageData | null> {
  const { artist, release } = await params;
  const admin = createServiceClient();
  if (!admin) return null;
  return loadReleasePage(admin, artist.toLowerCase(), release.toLowerCase()).catch(() => null);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await load(params);
  if (!page) return { title: 'Not available', robots: { index: false, follow: false } };
  const name = page.artistName ? `${page.title} by ${page.artistName}` : page.title;
  return { title: name, description: `Buy ${name} straight from the artist, or play it on your music app.` };
}

/**
 * A rollout's release page (#1626): buy the song, or play it on any store,
 * from one link. Server-rendered, so it shows before the script arrives.
 */
export default async function ReleasePage({ params }: Props) {
  const page = await load(params);
  if (!page) notFound();
  return <ReleasePageClient page={page} />;
}
