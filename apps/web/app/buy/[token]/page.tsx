import type { Metadata } from 'next';
import { BuyClient } from './BuyClient';
import { load } from './load';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ token: string }> };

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
