import { describe, expect, it } from 'vitest';
import {
  MAX_SONG_TITLE,
  NO_FILE,
  NO_SMART_LINK,
  decidePitchSong,
  defaultPickedSong,
  formatDuration,
  isOwnSongPath,
  isSongOut,
  parseSongTitle,
  songListenUrl,
  songMetaLine,
  type SongFileSummary,
  type SongSummary,
} from './rules';

const file = (over: Partial<SongFileSummary> = {}): SongFileSummary => ({
  id: 'f1',
  versionNumber: 2,
  durationSeconds: 192,
  fileName: 'lagos rain.wav',
  token: 'tok123',
  ...over,
});

const song = (over: Partial<SongSummary> & { id: string }): SongSummary => ({
  title: 'Lagos Rain',
  stage: 'done',
  recordId: null,
  releaseId: 'r1',
  file: null,
  ...over,
});

describe('decidePitchSong', () => {
  it('sends the song page for a song that is not out', () => {
    expect(decidePitchSong({ out: false, smartLinkUrl: null, file: file(), origin: 'https://studio.urganize.app/' })).toEqual({
      ok: true,
      songUrl: 'https://studio.urganize.app/song/tok123',
      via: 'file',
    });
  });

  it('waits for an upload when there is no file', () => {
    expect(decidePitchSong({ out: false, smartLinkUrl: null, file: null, origin: 'https://x' })).toEqual({
      ok: false,
      code: 'no_file',
      error: NO_FILE,
    });
  });

  it('sends the smart link once the song is out, even with a file', () => {
    expect(decidePitchSong({ out: true, smartLinkUrl: 'https://alt.link/a', file: file(), origin: 'https://x' })).toEqual({
      ok: true,
      songUrl: 'https://alt.link/a',
      via: 'smart_link',
    });
  });

  it('asks for the smart link when the song is out without one', () => {
    expect(decidePitchSong({ out: true, smartLinkUrl: null, file: file(), origin: 'https://x' })).toEqual({
      ok: false,
      code: 'no_smart_link',
      error: NO_SMART_LINK,
    });
  });
});

describe('isSongOut', () => {
  const noonLagos = Date.parse('2026-12-03T11:00:00Z');
  it('is out on and after release day', () => {
    expect(isSongOut('2026-12-03', noonLagos)).toBe(true);
    expect(isSongOut('2026-11-01', noonLagos)).toBe(true);
  });
  it('is not out before release day or with no date', () => {
    expect(isSongOut('2026-12-04', noonLagos)).toBe(false);
    expect(isSongOut(null, noonLagos)).toBe(false);
  });
});

describe('song lines', () => {
  it('formats a length', () => {
    expect(formatDuration(192)).toBe('3:12');
    expect(formatDuration(59.6)).toBe('1:00');
    expect(formatDuration(null)).toBe('');
    expect(formatDuration(0)).toBe('');
  });

  it('says what a song row shows', () => {
    expect(songMetaLine({ file: file() }, false)).toBe('Version 2 · 3:12');
    expect(songMetaLine({ file: file({ durationSeconds: null }) }, false)).toBe('Version 2');
    expect(songMetaLine({ file: null }, false)).toBe('No file yet');
    expect(songMetaLine({ file: file() }, true)).toBe('Out · sends your smart link');
  });

  it('builds the listen link without a double slash', () => {
    expect(songListenUrl('https://studio.urganize.app//', 'abc')).toBe('https://studio.urganize.app/song/abc');
  });
});

describe('parseSongTitle', () => {
  it('cleans spaces and refuses empty or long names', () => {
    expect(parseSongTitle('  Lagos   Rain ')).toBe('Lagos Rain');
    expect(parseSongTitle('   ')).toBeNull();
    expect(parseSongTitle(42)).toBeNull();
    expect(parseSongTitle('a'.repeat(MAX_SONG_TITLE + 1))).toBeNull();
  });
});

describe('isOwnSongPath', () => {
  it('accepts only paths inside the song folder', () => {
    expect(isOwnSongPath('s1', 'songs/s1/v1.mp3')).toBe(true);
    expect(isOwnSongPath('s1', 'songs/s2/v1.mp3')).toBe(false);
    expect(isOwnSongPath('s1', 'songs/s1/../s2/v1.mp3')).toBe(false);
    expect(isOwnSongPath('s1', null)).toBe(false);
  });
});

describe('defaultPickedSong', () => {
  const songs = [song({ id: 'a' }), song({ id: 'b', file: file() })];
  it('keeps the current pick when it is still there', () => {
    expect(defaultPickedSong(songs, 'a')).toBe('a');
  });
  it('opens on the first song with a file, else the first song', () => {
    expect(defaultPickedSong(songs, 'gone')).toBe('b');
    expect(defaultPickedSong([song({ id: 'a' })], null)).toBe('a');
    expect(defaultPickedSong([], null)).toBeNull();
  });
});
