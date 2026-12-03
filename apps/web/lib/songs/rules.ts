// Songs you pick and pitch (#1501): the pure rules. No database, no network,
// so every decision here is unit-tested directly (lib/songs/rules.test.ts).
//
// One song object for the whole life of a song: a `record_songs` row. It can
// belong to a project (record_id), to a rollout (release_id), or both. Its audio
// lives in `song_files`, one row per uploaded version; the newest is "the song".

import { isReleasedOn } from '@/lib/altlink/rules';
import type { SongStage } from '@/lib/next-records';

export const MAX_SONG_TITLE = 120;
export const MAX_SONGS_PER_ROLLOUT = 30;

export type SongFileSummary = {
  id: string;
  versionNumber: number;
  durationSeconds: number | null;
  fileName: string;
  /** The key to the public page a curator opens: /song/<token>. */
  token: string;
};

export type SongSummary = {
  id: string;
  title: string;
  stage: SongStage;
  recordId: string | null;
  releaseId: string | null;
  /** The newest version, or null when nothing is uploaded yet. */
  file: SongFileSummary | null;
};

/** A song is out on its rollout's release day (Lagos), the smart link rule. */
export function isSongOut(releaseDate: string | null | undefined, nowMs: number): boolean {
  return isReleasedOn(releaseDate, nowMs);
}

export type PitchSongDecision =
  | { ok: true; songUrl: string; via: 'file' | 'smart_link' }
  | { ok: false; code: 'no_file' | 'no_smart_link'; error: string };

export const NO_FILE = 'Upload the song first.';
export const NO_SMART_LINK = 'This song is out, so pitches send your smart link. Set it up first.';

/**
 * What a curator gets for a picked song (Oyin, 3 Dec 2026):
 *   not out yet -> the page that plays the newest uploaded version;
 *   out         -> the rollout's Altlink smart link, never a pasted link.
 */
export function decidePitchSong(input: {
  out: boolean;
  smartLinkUrl: string | null;
  file: SongFileSummary | null;
  origin: string;
}): PitchSongDecision {
  if (input.out) {
    return input.smartLinkUrl
      ? { ok: true, songUrl: input.smartLinkUrl, via: 'smart_link' }
      : { ok: false, code: 'no_smart_link', error: NO_SMART_LINK };
  }
  if (!input.file) return { ok: false, code: 'no_file', error: NO_FILE };
  return { ok: true, songUrl: songListenUrl(input.origin, input.file.token), via: 'file' };
}

export function songListenUrl(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, '')}/song/${token}`;
}

/** "3:12" from seconds; empty when unknown. */
export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '';
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** The small line under a song's name: "Version 2 · 3:12", "No file yet", "Out · sends your smart link". */
export function songMetaLine(song: Pick<SongSummary, 'file'>, out: boolean): string {
  if (out) return 'Out · sends your smart link';
  if (!song.file) return 'No file yet';
  const length = formatDuration(song.file.durationSeconds);
  return length ? `Version ${song.file.versionNumber} · ${length}` : `Version ${song.file.versionNumber}`;
}

/** A clean song name, or null. */
export function parseSongTitle(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const title = value.replace(/\s+/g, ' ').trim();
  if (!title || title.length > MAX_SONG_TITLE) return null;
  return title;
}

/** Where a song's files live in storage. */
export function songFolder(songId: string): string {
  return `songs/${songId}/`;
}

/** A storage path is this song's own, so a body can never point at another file. */
export function isOwnSongPath(songId: string, path: unknown): path is string {
  return typeof path === 'string' && path.startsWith(songFolder(songId)) && !path.includes('..');
}

/** The song the picker opens on: the one already picked, else the first with a file, else the first. */
export function defaultPickedSong(songs: SongSummary[], current: string | null): string | null {
  if (current && songs.some((song) => song.id === current)) return current;
  return (songs.find((song) => song.file) ?? songs[0])?.id ?? null;
}
