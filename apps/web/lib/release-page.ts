// A rollout's public release page (#1626, mock docs/mocks/release-page): the
// pure rules. One link where a fan can buy the song or play it on any store.
// No database and no network, so every decision here is unit-tested
// (lib/release-page.test.ts). The I/O is lib/release-page-server.ts.

import reservedSlugs from './release-page-reserved.json';
import { isReleasedOn, orderPlatforms, type SmartLinkPlatform } from '@/lib/altlink/rules';

/** Where release pages are shared from (#1615: the app answers on urganize.co). */
export const RELEASE_PAGE_ORIGIN = 'https://urganize.co';

/** The route that renders a page; next.config.js rewrites /<artist>/<release> to it. */
export const RELEASE_PAGE_APP_PATH = '/m';

const PART_MAX = 40;

/**
 * First parts of an address the app or the website already uses (their pages,
 * public folders and redirects). A release page lives at /<artist>/<release>
 * and is only reached when nothing else answers, so an artist slug must never
 * be one of these. One list, read here and by next.config.js; the test fails
 * if either app grows a top-level folder it does not cover.
 */
export const RESERVED_ARTIST_SLUGS: readonly string[] = reservedSlugs;
const RESERVED = new Set<string>(RESERVED_ARTIST_SLUGS);
const PART = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** "Lagos Nights!" -> "lagos-nights". Accents dropped, never empty. */
export function slugPart(value: string, fallback = 'music'): string {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, PART_MAX)
    .replace(/-+$/g, '');
  return slug || fallback;
}

/**
 * The address for a rollout: the artist, then the release. A taken address
 * gets -2, -3 and so on, on the release half, so the artist half still reads
 * as theirs.
 */
export function buildPageSlug(artist: string, title: string, attempt = 1): string {
  const release = slugPart(title, 'release');
  const suffix = attempt > 1 ? `-${attempt}` : '';
  const artistPart = slugPart(artist, 'artist');
  const safeArtist = RESERVED.has(artistPart) ? `${artistPart.slice(0, PART_MAX - 6)}-music` : artistPart;
  return `${safeArtist}/${release.slice(0, PART_MAX - suffix.length).replace(/-+$/g, '')}${suffix}`;
}

/** Both halves of an address, checked before anything is read. */
export function isPageSlugParts(artist: unknown, release: unknown): boolean {
  return (
    typeof artist === 'string' &&
    typeof release === 'string' &&
    artist.length <= PART_MAX &&
    release.length <= PART_MAX + 6 &&
    PART.test(artist) &&
    PART.test(release) &&
    !RESERVED.has(artist)
  );
}

export const releasePageUrl = (slug: string): string => `${RELEASE_PAGE_ORIGIN}/${slug}`;

/** Before release day the page offers pre-save; from the day itself, buy and play. */
export type ReleasePhase = 'presave' | 'out';

export function releasePhase(releaseDate: string | null | undefined, nowMs: number): ReleasePhase {
  if (!releaseDate) return 'out';
  return isReleasedOn(releaseDate, nowMs) ? 'out' : 'presave';
}

export type StoreRow = { name: string; url: string };

/** The stores Altlink has found, found ones only, in Altlink's order. */
export function storeRows(platforms: SmartLinkPlatform[] | null | undefined): StoreRow[] {
  if (!platforms?.length) return [];
  return orderPlatforms(platforms)
    .filter((p) => p.isActive && p.url && /^https:\/\//.test(p.url))
    .map((p) => ({ name: p.name, url: p.url as string }));
}

export type PageSong = {
  title: string;
  durationSeconds: number | null;
  /** The buy page token when the song is on sale, else null. */
  buyToken: string | null;
  totalKobo: number | null;
};

/** A page is worth showing when a fan can buy something or play it somewhere. */
export function hasReleasePageContent(input: { songs: PageSong[]; stores: StoreRow[]; smartLinkUrl: string | null }): boolean {
  return input.songs.some((s) => s.buyToken) || input.stores.length > 0 || Boolean(input.smartLinkUrl);
}

/** "3:12" for a song's length. */
export function songLength(seconds: number | null): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return '';
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** "Out Friday, 20 December" under the title before release day (Lagos time). */
export function outOnLine(releaseDate: string): string {
  const day = /^(\d{4}-\d{2}-\d{2})/.exec(releaseDate)?.[1];
  if (!day) return '';
  const date = new Date(`${day}T12:00:00Z`);
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
  const rest = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  return `Out ${weekday}, ${rest}`;
}
