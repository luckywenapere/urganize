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
    expect(rootPathForHost('music.urganize.app')).toBe('/dashboard');
    expect(rootPathForHost('MUSIC.urganize.app:443')).toBe('/dashboard');
    expect(rootPathForHost('team.urganize.app')).toBe('/dashboard');
    expect(rootPathForHost('localhost:3000')).toBe('/dashboard');
    expect(rootPathForHost(null)).toBe('/dashboard');
  });
  it('does not mistake a look-alike for the music address', () => {
    expect(isMusicHost('music.urganize.app.evil.com')).toBe(false);
    expect(isMusicHost('notmusic.urganize.app')).toBe(false);
  });
});

describe('entryPathForRequest', () => {
  it('sends a signed-out visit to a live team address straight to sign-in (#1380)', () => {
    expect(entryPathForRequest('team.urganize.app', false)).toBe('/auth');
    expect(entryPathForRequest('app.urganize.app', false)).toBe('/auth');
  });
  it('sends a signed-in visit to the workspace', () => {
    expect(entryPathForRequest('team.urganize.app', true)).toBe('/dashboard');
  });
  it('treats the music address like the team address while music is closed', () => {
    expect(entryPathForRequest('music.urganize.app', false)).toBe('/auth');
    expect(entryPathForRequest('music.urganize.app', true)).toBe('/dashboard');
  });
  it('keeps previews and local copies on the workspace, where the hint cookie never exists', () => {
    expect(entryPathForRequest('localhost:3100', false)).toBe('/dashboard');
    expect(entryPathForRequest('urganize-git-x.vercel.app', false)).toBe('/dashboard');
    expect(entryPathForRequest('evilurganize.app', false)).toBe('/dashboard');
    expect(entryPathForRequest(null, false)).toBe('/dashboard');
  });
});

describe('defaultSignInPath', () => {
  it('lands every sign-in in the workspace while music is closed', () => {
    expect(defaultSignInPath('music.urganize.app')).toBe('/dashboard');
    expect(defaultSignInPath('team.urganize.app')).toBe('/dashboard');
  });
});

describe('musicHref', () => {
  it('points the live workspace at the music address', () => {
    expect(musicHref('studio.urganize.app')).toBe('https://music.urganize.app/music');
    expect(musicHref('team.urganize.app')).toBe('https://music.urganize.app/music');
    expect(musicHref('app.urganize.app', '/music?upload=1')).toBe('https://music.urganize.app/music?upload=1');
  });
  it('stays relative on the music address, previews and local copies', () => {
    expect(musicHref('music.urganize.app')).toBe('/music');
    expect(musicHref('urganize-git-x.vercel.app')).toBe('/music');
    expect(musicHref('localhost:3917')).toBe('/music');
    expect(musicHref(null)).toBe('/music');
  });
});

describe('teamHref', () => {
  it('points the music address at the workspace address', () => {
    expect(teamHref('music.urganize.app')).toBe('https://studio.urganize.app/dashboard');
    expect(teamHref('music.urganize.app', '/curator')).toBe('https://studio.urganize.app/curator');
  });
  it('stays relative everywhere else', () => {
    expect(teamHref('studio.urganize.app')).toBe('/dashboard');
    expect(teamHref('team.urganize.app')).toBe('/dashboard');
    expect(teamHref('localhost:3917', '/curator')).toBe('/curator');
  });
});
