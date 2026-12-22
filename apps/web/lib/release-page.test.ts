import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildPageSlug,
  hasReleasePageContent,
  isPageSlugParts,
  RESERVED_ARTIST_SLUGS,
  outOnLine,
  releasePageUrl,
  releasePhase,
  slugPart,
  songLength,
  storeRows,
} from './release-page';

const SLUG_SHAPE = /^[a-z0-9]+(-[a-z0-9]+)*\/[a-z0-9]+(-[a-z0-9]+)*$/;

describe('slugPart', () => {
  it('turns a name into a clean slug', () => {
    expect(slugPart('Lagos Nights!')).toBe('lagos-nights');
    expect(slugPart('  Burna  Boy ')).toBe('burna-boy');
    expect(slugPart('Beyoncé')).toBe('beyonce');
    expect(slugPart('Ọmọ Ìyá')).toBe('omo-iya');
  });
  it('never returns an empty part', () => {
    expect(slugPart('???')).toBe('music');
    expect(slugPart('', 'artist')).toBe('artist');
  });
  it('caps the length without a trailing dash', () => {
    const part = slugPart('a '.repeat(60));
    expect(part.length).toBeLessThanOrEqual(40);
    expect(part.endsWith('-')).toBe(false);
  });
});

describe('buildPageSlug', () => {
  it('is the artist then the release', () => {
    expect(buildPageSlug('Dorian', 'Lagos Nights')).toBe('dorian/lagos-nights');
  });
  it('numbers a taken address on the release half', () => {
    expect(buildPageSlug('Dorian', 'Lagos Nights', 2)).toBe('dorian/lagos-nights-2');
  });
  it('always matches the database shape and length, even for odd input', () => {
    for (const [artist, title] of [
      ['', ''],
      ['!!!', '???'],
      ['x'.repeat(80), 'y'.repeat(80)],
      ['Wizkid', 'Made in Lagos (Deluxe) — Vol. 2'],
    ]) {
      for (const attempt of [1, 2, 37]) {
        const slug = buildPageSlug(artist, title, attempt);
        expect(slug).toMatch(SLUG_SHAPE);
        expect(slug.length).toBeLessThanOrEqual(100);
        const [a, r] = slug.split('/');
        expect(isPageSlugParts(a, r)).toBe(true);
      }
    }
  });
});

describe('isPageSlugParts', () => {
  it('refuses anything that is not two clean slugs', () => {
    expect(isPageSlugParts('dorian', 'lagos-nights')).toBe(true);
    expect(isPageSlugParts('Dorian', 'lagos-nights')).toBe(false);
    expect(isPageSlugParts('dorian', '../etc')).toBe(false);
    expect(isPageSlugParts('dorian', '')).toBe(false);
    expect(isPageSlugParts(undefined, 'x')).toBe(false);
  });
});

describe('releasePhase', () => {
  const now = Date.parse('2026-12-19T10:00:00Z');
  it('offers pre-save before release day and buy from the day itself', () => {
    expect(releasePhase('2026-12-25', now)).toBe('presave');
    expect(releasePhase('2026-12-19', now)).toBe('out');
    expect(releasePhase('2026-11-01', now)).toBe('out');
  });
  it('treats a rollout with no date as out', () => {
    expect(releasePhase(null, now)).toBe('out');
  });
});

describe('storeRows', () => {
  const store = (id: string, name: string, url: string | null = `https://x.example/${id}`) => ({ id, name, url, isActive: Boolean(url) });
  it('shows only the six stores African fans use, in fan order (#1676)', () => {
    const rows = storeRows([
      store('amazon', 'Amazon'), store('spotify', 'Spotify'), store('youtube', 'YouTube'), store('kkbox', 'Kkbox'),
      store('apple', 'Apple Music'), store('youtube-music', 'Youtube Music'), store('boomplay', 'Boomplay'),
      store('audiomack', 'Audiomack'), store('deezer', 'Deezer'), store('tidal', 'TIDAL'),
    ]);
    expect(rows.map((r) => r.name)).toEqual(['Audiomack', 'Boomplay', 'Spotify', 'Apple Music', 'YouTube Music', 'YouTube']);
    expect(rows[0]).toEqual({ name: 'Audiomack', url: 'https://x.example/audiomack' });
  });
  it('drops missing stores and unsafe links', () => {
    const rows = storeRows([
      store('apple', 'Apple Music', null),
      store('spotify', 'Spotify', 'https://open.spotify.com/x'),
      { id: 'boomplay', name: 'Boomplay', url: 'javascript:alert(1)', isActive: true },
    ]);
    expect(rows).toEqual([{ name: 'Spotify', url: 'https://open.spotify.com/x' }]);
  });
  it('is empty with nothing found, or none of the six', () => {
    expect(storeRows(null)).toEqual([]);
    expect(storeRows([store('tidal', 'TIDAL'), store('deezer', 'Deezer')])).toEqual([]);
  });
});

describe('hasReleasePageContent', () => {
  const song = (buyToken: string | null) => ({ title: 'x', durationSeconds: null, buyToken, totalKobo: null });
  it('needs something to buy or somewhere to play', () => {
    expect(hasReleasePageContent({ songs: [song(null)], stores: [], smartLinkUrl: null })).toBe(false);
    expect(hasReleasePageContent({ songs: [song('t')], stores: [], smartLinkUrl: null })).toBe(true);
    expect(hasReleasePageContent({ songs: [], stores: [{ name: 'S', url: 'https://x' }], smartLinkUrl: null })).toBe(true);
    expect(hasReleasePageContent({ songs: [], stores: [], smartLinkUrl: 'https://music.altlink.co/x' })).toBe(true);
  });
});

describe('small labels', () => {
  it('formats a song length and an out-on line', () => {
    expect(songLength(192)).toBe('3:12');
    expect(songLength(null)).toBe('');
    expect(songLength(0)).toBe('');
    expect(outOnLine('2026-12-20')).toBe('Out Sunday, 20 December');
    expect(outOnLine('nonsense')).toBe('');
  });
  it('builds the share address on the website', () => {
    expect(releasePageUrl('dorian/lagos-nights')).toBe('https://urganize.co/dorian/lagos-nights');
  });
});

describe('reserved first parts', () => {
  const apps = path.resolve(__dirname, '../..');
  it('never builds an address the app or the website already uses', () => {
    expect(buildPageSlug('Pricing', 'Lagos Nights')).toBe('pricing-music/lagos-nights');
    expect(buildPageSlug('API', 'x')).toBe('api-music/x');
    expect(buildPageSlug('Home', 'x')).toBe('home-music/x');
    expect(isPageSlugParts('guides', 'anything')).toBe(false);
    expect(isPageSlugParts('artistes', 'anything')).toBe(false);
  });
  it('covers every top-level folder of both apps', () => {
    const dirs = (dir: string) =>
      readdirSync(path.join(apps, dir), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
    const folders = [
      ...dirs('web/app'),
      ...dirs('web/app/(workspace)'),
      ...dirs('web/public'),
      ...dirs('homepage/app'),
      ...dirs('homepage/public'),
    ].filter((name) => /^[a-z0-9-]+$/.test(name));
    expect(folders.length).toBeGreaterThan(40);
    const missing = folders.filter((name) => !RESERVED_ARTIST_SLUGS.includes(name));
    expect(missing).toEqual([]);
  });
  it('is the list next.config.js rewrites around', () => {
    const config = readFileSync(path.join(apps, 'web/next.config.js'), 'utf8');
    expect(config).toContain("require('./lib/release-page-reserved.json')");
  });
});
