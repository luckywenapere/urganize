import { describe, expect, it } from 'vitest';
import { MUSIC_SIDE_OPEN, defaultSignInPath, entryPathForRequest, isMusicHost, musicHref, rootPathForHost, teamHref } from './music-host';

// The public music side is closed (#1460). These pin what the music address
// does while it is: it opens the workspace like every other address.
describe('MUSIC_SIDE_OPEN', () => {
  it('is closed until the music side comes back under the app', () => {
    expect(MUSIC_SIDE_OPEN).toBe(false);
  });
});

describe('rootPathForHost', () => {
  it('opens the workspace on every address while music is closed (#1460)', () => {
    expect(rootPathForHost('music.urganize.co')).toBe('/dashboard');
    expect(rootPathForHost('MUSIC.urganize.co:443')).toBe('/dashboard');
    expect(rootPathForHost('studio.urganize.co')).toBe('/dashboard');
    expect(rootPathForHost('localhost:3000')).toBe('/dashboard');
    expect(rootPathForHost(null)).toBe('/dashboard');
  });
  it('does not mistake a look-alike for the music address', () => {
    expect(isMusicHost('music.urganize.co.evil.com')).toBe(false);
    expect(isMusicHost('notmusic.urganize.co')).toBe(false);
  });
});

describe('entryPathForRequest', () => {
  it('sends a signed-out visit to a live team address straight to sign-in (#1380)', () => {
    expect(entryPathForRequest('studio.urganize.co', false)).toBe('/auth');
    expect(entryPathForRequest('studio.urganize.co', false)).toBe('/auth');
  });
  it('sends a signed-in visit to the workspace', () => {
    expect(entryPathForRequest('studio.urganize.co', true)).toBe('/dashboard');
  });
  it('treats the music address like the team address while music is closed', () => {
    expect(entryPathForRequest('music.urganize.co', false)).toBe('/auth');
    expect(entryPathForRequest('music.urganize.co', true)).toBe('/dashboard');
  });
  it('keeps previews and local copies on the workspace, where the hint cookie never exists', () => {
    expect(entryPathForRequest('localhost:3100', false)).toBe('/dashboard');
    expect(entryPathForRequest('urganize-git-x.vercel.app', false)).toBe('/dashboard');
    expect(entryPathForRequest('evilurganize.co', false)).toBe('/dashboard');
    expect(entryPathForRequest(null, false)).toBe('/dashboard');
  });
});

describe('defaultSignInPath', () => {
  it('lands every sign-in in the workspace while music is closed', () => {
    expect(defaultSignInPath('music.urganize.co')).toBe('/dashboard');
    expect(defaultSignInPath('studio.urganize.co')).toBe('/dashboard');
  });
});

describe('musicHref', () => {
  it('points the live workspace at the music address', () => {
    expect(musicHref('studio.urganize.co')).toBe('https://music.urganize.co/music');
    expect(musicHref('studio.urganize.co', '/music?upload=1')).toBe('https://music.urganize.co/music?upload=1');
  });
  it('stays relative on the music address, previews and local copies', () => {
    expect(musicHref('music.urganize.co')).toBe('/music');
    expect(musicHref('urganize-git-x.vercel.app')).toBe('/music');
    expect(musicHref('localhost:3917')).toBe('/music');
    expect(musicHref(null)).toBe('/music');
  });
});

describe('teamHref', () => {
  it('points the music address at the workspace address', () => {
    expect(teamHref('music.urganize.co')).toBe('https://studio.urganize.co/dashboard');
    expect(teamHref('music.urganize.co', '/curator')).toBe('https://studio.urganize.co/curator');
  });
  it('stays relative everywhere else', () => {
    expect(teamHref('studio.urganize.co')).toBe('/dashboard');
    expect(teamHref('studio.urganize.co')).toBe('/dashboard');
    expect(teamHref('localhost:3917', '/curator')).toBe('/curator');
  });
});
