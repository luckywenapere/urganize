import type { Metadata } from 'next';
import { BuyClient } from './BuyClient';
import { load } from './load';
import { buyPreview } from '@/lib/link-preview-pages';
import { songLinkMetadata, songLinkName } from '@/lib/link-preview';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const page = await load(token);
  if (page.state === 'missing') return { title: 'Not available', robots: { index: false, follow: false } };
  const name = songLinkName(page);
  return songLinkMetadata({
    song: buyPreview(page),
    title: `Buy ${name}`,
    description: page.state === 'on' ? 'Play it, then buy it straight from the artist.' : 'This song is not on sale right now.',
    path: `/buy/${token}`,
  });
}

/**
 * A song's buy page (#1544): a fan plays 30 seconds, types an email and pays
 * once. No account. The card is server-rendered, so it shows before the
 * script arrives on a slow connection.
 */
export default async function BuyPage({ params }: Props) {
  const { token } = await params;
  return <BuyClient token={token} page={await load(token)} />;
}
