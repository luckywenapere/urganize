import { permanentRedirect } from 'next/navigation';
import { projectHref } from '@/lib/artist-page';

// Project pages moved from /records/ to /projects/ (#1389). Old links in
// emails, pushes, chat and bookmarks land here and go on to the new address.
export default async function OldRecordPage({
  params,
  searchParams,
}: {
  params: Promise<{ artistId: string; recordId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { artistId, recordId } = await params;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) query.append(key, v);
  }
  const rest = query.toString();
  permanentRedirect(`${projectHref(decodeURIComponent(artistId), decodeURIComponent(recordId))}${rest ? `?${rest}` : ''}`);
}
