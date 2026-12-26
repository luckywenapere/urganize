// Selling from a drop's Fan page tab (#1805, mock docs/mocks/sell-released-song):
// the pure rules. A drop with no project, or one that is already out, sells
// here. The money rules stay in lib/song-sales.ts; the reads are in
// lib/fan-page-sale-server.ts.

import { chargeForPrice, formatNaira, nairaToKobo, splitSongPrice, SONG_PRICE_MIN_KOBO, validateSongPrice } from './song-sales';
import type { ArtistLock } from './artist-verification';
import { MAX_SONGS_PER_ROLLOUT } from './songs/rules';

/** none: never on sale. bank: priced, but its bank is still being checked. */
export type FanPageSaleState = 'none' | 'on' | 'off' | 'bank';

export type FanPageSong = {
  id: string;
  title: string;
  file: { fileName: string; durationSeconds: number | null } | null;
  priceKobo: number | null;
  state: FanPageSaleState;
  sold: number;
};

/** What GET /api/releases/<id>/fan-page answers. */
export type FanPagePayload = {
  url: string | null;
  /** Set while the artist is not verified: new sales and a new page wait (#1853). */
  lock: ArtistLock | null;
  canWrite: boolean;
  /** Release day has come, so the page sells now. */
  out: boolean;
  /** This person's bank is still being checked, so they cannot start a sale. */
  bankReview: boolean;
  releaseType: string;
  coverUrl: string | null;
  songs: FanPageSong[];
};

/** The same rule the public page uses: on, a file to sell, a bank to pay. */
export function saleState(sale: { status: 'on' | 'off'; hasBank: boolean } | null, hasFile: boolean): FanPageSaleState {
  if (!sale || !hasFile) return 'none';
  if (sale.status === 'off') return 'off';
  return sale.hasBank ? 'on' : 'bank';
}

export function fanPageSongLine(song: FanPageSong): string {
  if (song.state === 'on') return `${formatNaira(song.priceKobo ?? 0)} · ${song.sold} sold`;
  if (song.state === 'off') return `Paused · ${song.sold} sold`;
  if (song.state === 'bank') return 'Waiting for your bank check';
  return 'Not on sale yet';
}

/** The one line under "Your fan page". */
export function fanPageIntro(input: {
  title: string;
  url: string | null;
  out: boolean;
  canWrite: boolean;
  bankReview: boolean;
  lock?: ArtistLock | null;
  songs: FanPageSong[];
}): string {
  const { title, songs } = input;
  if (!input.url && input.lock) return `This page opens once ${input.lock.artistName} is verified.`;
  if (input.canWrite && input.bankReview && songs.length > 0 && songs.every((song) => song.state === 'none')) {
    return 'We are checking your bank. When that is done, come back here and start selling.';
  }
  if (!input.url) {
    if (songs.some((song) => song.state === 'bank')) return 'It goes live once your bank check is done.';
    if (songs.some((song) => song.state === 'off')) return 'Selling is paused, so this page is off. Start selling again to bring it back.';
    return input.canWrite
      ? `Put ${title} on sale and this page goes live. You do not need to be on a store first.`
      : `It goes live once ${title} is on a store or on sale.`;
  }
  const on = songs.filter((song) => song.state === 'on').length;
  if (on === 0) return `One link for fans to play ${title} on their app.`;
  if (!input.out) return `Fans can buy ${title} here from release day.`;
  if (songs.length > 1) return `${on} of ${songs.length} songs ${on === 1 ? 'is' : 'are'} on sale.`;
  return `${title} is on sale. Share this link with your fans.`;
}

/** A single holds one song; an EP or album takes more, up to the drop's limit. */
export function canAddSong(releaseType: string, count: number): boolean {
  return releaseType === 'single' ? count === 0 : count < MAX_SONGS_PER_ROLLOUT;
}

/** Under the price: what the artist gets and what a fan pays, once it is a real price. */
export function priceHint(price: string): string {
  const kobo = nairaToKobo(price) ?? 0;
  if (!validateSongPrice(kobo).ok) return `From ${formatNaira(SONG_PRICE_MIN_KOBO)}. Fans pay the small card fee on top.`;
  return `You get ${formatNaira(splitSongPrice(kobo).artistShareKobo)}. A fan pays ${formatNaira(chargeForPrice(kobo).totalKobo)} with the card fee.`;
}
