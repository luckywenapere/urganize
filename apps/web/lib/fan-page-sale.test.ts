import { describe, expect, it } from 'vitest';
import { canAddSong, fanPageIntro, fanPageSongLine, priceHint, saleState, type FanPageSong } from './fan-page-sale';

const song = (over: Partial<FanPageSong> = {}): FanPageSong => ({
  id: 's1', title: 'Honest', file: null, priceKobo: null, state: 'none', sold: 0, ...over,
});
const URL_ = 'https://urganize.co/babyboy-dorian/honest';

describe('saleState', () => {
  it('is on sale only with a file and a bank to pay, the buy page rule', () => {
    expect(saleState({ status: 'on', hasBank: true }, true)).toBe('on');
    expect(saleState({ status: 'on', hasBank: false }, true)).toBe('bank');
    expect(saleState({ status: 'on', hasBank: true }, false)).toBe('none');
    expect(saleState({ status: 'off', hasBank: true }, true)).toBe('off');
    expect(saleState(null, true)).toBe('none');
  });
});

describe('fanPageSongLine', () => {
  it('says the price and the count, or why it is not selling', () => {
    expect(fanPageSongLine(song({ state: 'on', priceKobo: 50_000, sold: 12 }))).toBe('₦500 · 12 sold');
    expect(fanPageSongLine(song({ state: 'off', priceKobo: 50_000, sold: 3 }))).toBe('Paused · 3 sold');
    expect(fanPageSongLine(song({ state: 'bank', priceKobo: 50_000 }))).toBe('Waiting for your bank check');
    expect(fanPageSongLine(song())).toBe('Not on sale yet');
  });
});

describe('fanPageIntro', () => {
  const base = { title: 'Honest', url: URL_, out: true, canWrite: true, bankReview: false, songs: [] as FanPageSong[] };
  it('offers selling when nothing is live', () => {
    expect(fanPageIntro({ ...base, url: null })).toBe('Put Honest on sale and this page goes live. You do not need to be on a store first.');
  });
  it('says why a page that was live is off', () => {
    expect(fanPageIntro({ ...base, url: null, songs: [song({ state: 'off' })] })).toBe('Selling is paused, so this page is off. Start selling again to bring it back.');
    expect(fanPageIntro({ ...base, url: null, songs: [song({ state: 'bank' })] })).toBe('It goes live once your bank check is done.');
  });
  it('says to come back while the bank is checked, since no price is saved until then', () => {
    const line = 'We are checking your bank. When that is done, come back here and start selling.';
    expect(fanPageIntro({ ...base, bankReview: true, songs: [song()] })).toBe(line);
    expect(fanPageIntro({ ...base, url: null, bankReview: true, songs: [song()] })).toBe(line);
  });
  it('never tells a view-only member to sell', () => {
    expect(fanPageIntro({ ...base, url: null, canWrite: false })).toBe('It goes live once Honest is on a store or on sale.');
  });
  it('names a single on sale and counts songs on a set', () => {
    const on = song({ state: 'on', priceKobo: 50_000 });
    expect(fanPageIntro({ ...base, songs: [on] })).toBe('Honest is on sale. Share this link with your fans.');
    expect(fanPageIntro({ ...base, songs: [on, song({ id: 's2' })] })).toBe('1 of 2 songs is on sale.');
    expect(fanPageIntro({ ...base, songs: [on, { ...on, id: 's2' }, song({ id: 's3' })] })).toBe('2 of 3 songs are on sale.');
  });
  it('says buying waits for release day when the song is not out', () => {
    expect(fanPageIntro({ ...base, out: false, songs: [song({ state: 'on', priceKobo: 50_000 })] })).toBe('Fans can buy Honest here from release day.');
  });
  it('is about playing when only the stores are live', () => {
    expect(fanPageIntro(base)).toBe('One link for fans to play Honest on their app.');
  });
});

describe('canAddSong', () => {
  it('is for a set, or a single with no song yet', () => {
    expect(canAddSong('single', 0)).toBe(true);
    expect(canAddSong('single', 1)).toBe(false);
    expect(canAddSong('ep', 3)).toBe(true);
    expect(canAddSong('album', 30)).toBe(false);
  });
});

describe('priceHint', () => {
  it('says what the artist gets and what a fan pays', () => {
    expect(priceHint('500')).toBe('You get ₦500. A fan pays ₦508 with the card fee.');
  });
  it('falls back to the floor for an empty or refused price', () => {
    expect(priceHint('')).toBe('From ₦200. Fans pay the small card fee on top.');
    expect(priceHint('50')).toBe('From ₦200. Fans pay the small card fee on top.');
  });
});
