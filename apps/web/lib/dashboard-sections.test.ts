import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DASHBOARD_SECTIONS, artistHref, artistIdFromPath, projectHref } from './artist-page';
import { HOME_PATH, isHomeLocation } from './home-path';

// An artist's page sits straight under /home (Oct 30, 2026, founder), so
// /artistes/<x> is an artist unless x is one of the app's own pages. The list
// is read from the folders on disk, not typed out here, so a new page added
// under app/(workspace) fails this test until it is named in DASHBOARD_SECTIONS.
const DASHBOARD_DIR = join(__dirname, '..', 'app', '(workspace)');

describe('the pages under /home', () => {
  it('names every folder under app/(workspace), and nothing else', () => {
    const folders = readdirSync(DASHBOARD_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('[') && !entry.name.startsWith('('))
      .map((entry) => entry.name)
      .sort();
    expect([...DASHBOARD_SECTIONS].sort()).toEqual(folders);
  });

  it('has no dynamic folder at the top, so no page can swallow another address', () => {
    const dynamic = readdirSync(DASHBOARD_DIR).filter((name) => name.startsWith('['));
    expect(dynamic).toEqual([]);
  });
});

describe('artistIdFromPath', () => {
  it('reads the artist from an artist page and its records', () => {
    expect(artistIdFromPath('/artistes/abc')).toBe('abc');
    expect(artistIdFromPath('/artistes/abc/records/r1')).toBe('abc');
    expect(artistIdFromPath(artistHref('a/1'))).toBe('a/1');
    expect(artistIdFromPath(projectHref('a1', 'r1'))).toBe('a1');
  });

  it('is null for Home and for every other page of the app', () => {
    expect(artistIdFromPath('/home')).toBeNull();
    expect(artistIdFromPath('/artistes')).toBeNull();
    expect(artistIdFromPath('/artistes/')).toBeNull();
    for (const section of DASHBOARD_SECTIONS) {
      expect(artistIdFromPath(`/${section}`)).toBeNull();
      expect(artistIdFromPath(`/${section === 'artistes' ? 'drops' : section}/x`)).toBeNull();
    }
    expect(artistIdFromPath('/settings')).toBeNull();
    expect(artistIdFromPath(null)).toBeNull();
  });
});

describe('isHomeLocation', () => {
  it('is Home at /home with no rollout open', () => {
    expect(isHomeLocation(HOME_PATH)).toBe(true);
    expect(isHomeLocation('/home/', '')).toBe(true);
    expect(isHomeLocation('/home', '?settings=team')).toBe(true);
  });

  it('is not Home on a rollout, which shares the path', () => {
    expect(isHomeLocation('/home', '?release=r1')).toBe(false);
    expect(isHomeLocation('/home', 'scene=brief&release=r1')).toBe(false);
  });

  it('is not Home anywhere else', () => {
    expect(isHomeLocation('/artistes')).toBe(false);
    expect(isHomeLocation('/artistes/abc')).toBe(false);
    expect(isHomeLocation('/team')).toBe(false);
    expect(isHomeLocation(null)).toBe(false);
  });
});
