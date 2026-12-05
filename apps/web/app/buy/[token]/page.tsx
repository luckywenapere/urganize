import type { Metadata } from 'next';
import { BuyClient } from './BuyClient';
import { createServiceClient } from '@/lib/feedback/server';
import { loadBuyPage, type BuyPage } from '@/lib/song-sales-server';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ token: string }> };

async function load(token: string): Promise<BuyPage> {
  const admin = createServiceClient();
  if (!admin) return { state: 'missing' };
  return loadBuyPage(admin, token);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const page = await load(token);
  if (page.state === 'missing') return { title: 'Not available', robots: { index: false, follow: false } };
  const title = page.artistName ? `${page.title} by ${page.artistName}` : page.title;
  return { title: `Buy ${title}`, description: `Buy ${title} straight from the artist.` };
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
