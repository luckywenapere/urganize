import { cache } from 'react';
import { createServiceClient } from '@/lib/feedback/server';
import { loadReleasePage, type ReleasePageData } from '@/lib/release-page-server';

// Read once per visit, shared by the layout (its colour) and the page.
// The website forwards urganize.co/<artist>/<release> here. Lower-cased so a
// link typed with capitals still opens.
export const load = cache(async (artist: string, release: string): Promise<ReleasePageData | null> => {
  const admin = createServiceClient();
  if (!admin) return null;
  return loadReleasePage(admin, artist.toLowerCase(), release.toLowerCase()).catch(() => null);
});
