import { describe, expect, it } from 'vitest';
import { countNewSince, inviteMessage, listenUrl } from './share';

describe('listenUrl', () => {
  it('joins the origin and the token without a double slash', () => {
    expect(listenUrl('https://studio.urganize.app/', 'abc')).toBe('https://studio.urganize.app/listen/abc');
    expect(listenUrl('https://studio.urganize.app', 'abc')).toBe('https://studio.urganize.app/listen/abc');
  });
});

describe('inviteMessage', () => {
  it('greets by first name and names the song and artist', () => {
    const text = inviteMessage({ name: 'Tunde Bakare', artistName: 'Dorian', title: 'Ohema', url: 'https://x/listen/t' });
    expect(text).toContain('Hi Tunde,');
    expect(text).toContain('Ohema by Dorian');
    expect(text.endsWith('https://x/listen/t')).toBe(true);
    expect(text).not.toContain('—');
  });
  it('leaves out the artist when there is none', () => {
    expect(inviteMessage({ name: ' ', artistName: '', title: 'Run', url: 'u' })).toContain("Hi there, here's Run.");
  });
});

describe('countNewSince', () => {
  const times = ['2026-11-29T10:00:00Z', '2026-11-28T10:00:00Z', '2026-11-27T10:00:00Z'];
  it('counts everything when never seen', () => expect(countNewSince(times, null)).toBe(3));
  it('counts only what came after the last look', () => expect(countNewSince(times, '2026-11-28T12:00:00Z')).toBe(1));
  it('counts nothing when seen after all of it', () => expect(countNewSince(times, '2026-11-30T00:00:00Z')).toBe(0));
});
