// What a chat or a feed shows when somebody shares a song link (#1845): the
// words and the address of the picture. Pure, so every rule is unit-tested.
// The picture is lib/link-preview-card.tsx, drawn by lib/link-preview-server.tsx.

import type { Metadata } from 'next';

export const LINK_PREVIEW_SIZE = { width: 1200, height: 630 };

export type LinkPreviewAction = 'Play' | 'Pre-save' | null;

export type LinkPreviewSong = {
  title: string;
  artistName: string;
  /** What the page lets a fan do; null draws no button. */
  action: LinkPreviewAction;
  /** The cover's signed link, if it has one. */
  coverUrl: string | null;
};

export const songLinkName = (song: { title: string; artistName: string }): string =>
  song.artistName ? `${song.title} by ${song.artistName}` : song.title;

/** Signed links change every hour; the file they point at does not. */
function coverKey(url: string | null): string {
  try {
    return url ? new URL(url).pathname : '';
  } catch {
    return '';
  }
}

/**
 * Apps keep a picture for as long as its address stays the same, so the
 * address changes whenever the words or the cover on it do.
 */
export function linkPreviewVersion(song: LinkPreviewSong): string {
  let hash = 5381;
  for (const char of JSON.stringify([song.title, song.artistName, song.action, coverKey(song.coverUrl)])) {
    hash = ((hash * 33) ^ (char.codePointAt(0) ?? 0)) >>> 0;
  }
  return hash.toString(36);
}

/**
 * The tags for one song link. Both blocks are complete on purpose: a page that
 * leaves out openGraph or twitter takes the site's own from the root layout,
 * which put our advert on every song an artist shared.
 */
export function songLinkMetadata(input: {
  song: LinkPreviewSong;
  description: string;
  /** The page's own route, without a trailing slash; the picture is at <path>/card. */
  path: string;
  title?: string;
}): Metadata {
  const name = songLinkName(input.song);
  const { description } = input;
  const url = `${input.path}/card?v=${linkPreviewVersion(input.song)}`;
  return {
    title: input.title ?? name,
    description,
    openGraph: {
      type: 'website',
      siteName: 'Urganize',
      title: name,
      description,
      images: [{ url, ...LINK_PREVIEW_SIZE, type: 'image/jpeg', alt: name }],
    },
    twitter: { card: 'summary_large_image', title: name, description, images: [url] },
  };
}

/** Bold DM Sans runs about 0.62 of its size per letter. */
const LETTER = 0.62;

/**
 * The biggest type that suits a title: short names go large, long ones step
 * down, and the longest word always fits the width so nothing breaks mid-word.
 */
export function titleSize(title: string, width: number, steps: readonly [number, number, number]): number {
  const letters = Array.from(title.trim());
  const step = letters.length <= 9 ? steps[0] : letters.length <= 18 ? steps[1] : steps[2];
  const longest = Math.max(1, ...title.trim().split(/\s+/).map((word) => Array.from(word).length));
  return Math.max(40, Math.min(step, Math.floor(width / (longest * LETTER))));
}
