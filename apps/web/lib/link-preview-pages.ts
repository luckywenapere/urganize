// What each public song page puts on its link preview (#1845). Types only from
// the server files, so this stays pure and testable.

import type { BuyPage } from '@/lib/song-sales-server';
import type { ReleasePageData } from '@/lib/release-page-server';
import { outOnLine } from '@/lib/release-page';
import type { LinkPreviewSong } from '@/lib/link-preview';

type ReleaseBits = Pick<ReleasePageData, 'title' | 'artistName' | 'phase' | 'releaseDate' | 'cover' | 'songs' | 'smartLinkUrl'>;

/** The page draws its Pre-save button only when there is somewhere to pre-save. */
function releaseAction(page: ReleaseBits): LinkPreviewSong['action'] {
  if (page.phase !== 'presave') return 'Play';
  return page.smartLinkUrl ? 'Pre-save' : null;
}

export function releasePreview(page: ReleaseBits): LinkPreviewSong {
  return {
    title: page.title,
    artistName: page.artistName,
    action: releaseAction(page),
    coverUrl: page.cover.url,
  };
}

/** The line under the name. It promises only what the page can do. */
export function releasePreviewLine(page: ReleaseBits): string {
  if (page.phase === 'presave') {
    const out = page.releaseDate ? outOnLine(page.releaseDate) : '';
    return [out ? `${out}.` : '', page.smartLinkUrl ? 'Pre-save it now.' : ''].filter(Boolean).join(' ') || 'Coming soon.';
  }
  return page.songs.some((song) => song.buyToken)
    ? 'Play it, or buy it straight from the artist.'
    : 'Play it on your music app.';
}

export function buyPreview(page: Exclude<BuyPage, { state: 'missing' }>): LinkPreviewSong {
  return {
    title: page.title,
    artistName: page.artistName,
    action: page.state === 'on' ? 'Play' : null,
    coverUrl: page.cover.url,
  };
}
