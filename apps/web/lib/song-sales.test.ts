import { describe, expect, it } from 'vitest';
import {
  SONG_DOWNLOAD_LIMIT,
  SONG_PRICE_MAX_KOBO,
  SONG_PRICE_MIN_KOBO,
  SONG_SALE_COMMISSION_BPS,
  chargeForPrice,
  decideDownload,
  downloadExpiresAt,
  generateSongSaleReference,
  isBuyToken,
  isSongSaleReference,
  maskFanEmail,
  normalizeFanEmail,
  paystackLocalFeeKobo,
  priceBreakdown,
  previewTimeLabel,
  saleLine,
  salesSentence,
  songDownloadName,
  splitSongPrice,
  validateSongPrice,
} from './song-sales';

describe('validateSongPrice', () => {
  it('takes ₦200 and refuses ₦199', () => {
    expect(validateSongPrice(20_000).ok).toBe(true);
    const low = validateSongPrice(19_900);
    expect(low.ok).toBe(false);
    if (!low.ok) expect(low.error).toContain('₦200');
  });
  it('refuses kobo, zero, negatives, non-integers and the typo ceiling', () => {
    expect(validateSongPrice(50_050).ok).toBe(false);
    expect(validateSongPrice(0).ok).toBe(false);
    expect(validateSongPrice(-500).ok).toBe(false);
    expect(validateSongPrice(500.5).ok).toBe(false);
    expect(validateSongPrice(SONG_PRICE_MAX_KOBO).ok).toBe(true);
    expect(validateSongPrice(SONG_PRICE_MAX_KOBO + 100).ok).toBe(false);
  });
});

describe('paystackLocalFeeKobo', () => {
  it('is 1.5% under ₦2,500, adds ₦100 from ₦2,500, and caps at ₦2,000', () => {
    expect(paystackLocalFeeKobo(50_000)).toBe(750);
    expect(paystackLocalFeeKobo(250_000)).toBe(3_750 + 10_000);
    expect(paystackLocalFeeKobo(100_000_000)).toBe(200_000);
  });
});

describe('chargeForPrice', () => {
  it('turns ₦500 into ₦508 with an ₦8 fee (the mock)', () => {
    expect(chargeForPrice(50_000)).toEqual({ totalKobo: 50_800, feeKobo: 800 });
  });

  // The invariant, across every allowed whole-naira price: the artist is never
  // short, the fan never pays a naira more than needed, and no kobo appear.
  it('always leaves the whole price after the fee, at the smallest whole-naira total', () => {
    // Every whole-naira price in range. Plain checks inside the loop, one
    // assertion at the end, so the sweep stays well inside the time limit.
    const wrong: number[] = [];
    for (let price = SONG_PRICE_MIN_KOBO; price <= SONG_PRICE_MAX_KOBO; price += 100) {
      const { totalKobo, feeKobo } = chargeForPrice(price);
      const less = totalKobo - 100;
      const ok =
        totalKobo % 100 === 0 &&
        totalKobo - feeKobo === price &&
        totalKobo - paystackLocalFeeKobo(totalKobo) >= price &&
        less - paystackLocalFeeKobo(less) < price;
      if (!ok) wrong.push(price);
    }
    expect(wrong).toEqual([]);
  });
});

describe('splitSongPrice', () => {
  it('gives the artist the whole price at the launch 0%', () => {
    expect(SONG_SALE_COMMISSION_BPS).toBe(0);
    expect(splitSongPrice(50_000)).toEqual({ artistShareKobo: 50_000, platformFeeKobo: 0 });
  });
  it('still adds up when a cut is switched on later', () => {
    for (const bps of [0, 500, 1000, 2000]) {
      for (const price of [20_000, 33_300, 50_000, 999_900]) {
        const { artistShareKobo, platformFeeKobo } = splitSongPrice(price, bps);
        expect(artistShareKobo + platformFeeKobo).toBe(price);
        expect(platformFeeKobo).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('references and tokens', () => {
  it('mints references the webhook recognises, and nothing else passes', () => {
    for (let i = 0; i < 20; i += 1) expect(isSongSaleReference(generateSongSaleReference())).toBe(true);
    expect(isSongSaleReference('urgpitch-abcdefgh12')).toBe(false);
    expect(isSongSaleReference('urgsong-')).toBe(false);
    expect(isSongSaleReference(null)).toBe(false);
  });
  it('accepts only URL-safe buy tokens of a sane length', () => {
    expect(isBuyToken('abcDEF123_-abcdef')).toBe(true);
    expect(isBuyToken('short')).toBe(false);
    expect(isBuyToken('has space in it 12345')).toBe(false);
  });
});

describe('fan emails', () => {
  it('normalises good emails and refuses bad ones', () => {
    expect(normalizeFanEmail('  Ada@Gmail.com ')).toBe('ada@gmail.com');
    expect(normalizeFanEmail('ada@gmail')).toBeNull();
    expect(normalizeFanEmail('not an email')).toBeNull();
    expect(normalizeFanEmail(42)).toBeNull();
  });
  it('masks the local part and keeps the domain', () => {
    expect(maskFanEmail('ada.obi@gmail.com')).toBe('ada•••@gmail.com');
    expect(maskFanEmail('ab@yahoo.com')).toBe('a•••@yahoo.com');
    expect(maskFanEmail('a@x.com')).toBe('a•••@x.com');
  });
});

describe('decideDownload', () => {
  const now = new Date('2026-12-05T12:00:00Z');
  const expiresAt = downloadExpiresAt(now);
  it('allows a paid purchase with downloads left', () => {
    expect(decideDownload({ status: 'paid', downloadCount: 0, expiresAt, now })).toEqual({ ok: true, left: SONG_DOWNLOAD_LIMIT });
  });
  it('refuses unpaid, used up and expired, in that order', () => {
    expect(decideDownload({ status: 'pending', downloadCount: 0, expiresAt, now })).toMatchObject({ reason: 'not_paid' });
    expect(decideDownload({ status: 'paid', downloadCount: SONG_DOWNLOAD_LIMIT, expiresAt, now })).toMatchObject({ reason: 'used_up' });
    const later = new Date(now.getTime() + 31 * 24 * 60 * 60 * 1000);
    expect(decideDownload({ status: 'paid', downloadCount: 0, expiresAt, now: later })).toMatchObject({ reason: 'expired' });
  });
});

describe('copy', () => {
  it('names the download file after the artist and song', () => {
    expect(songDownloadName('Lagos Nights', 'Dorian', 'final_v3.MP3')).toBe('Dorian - Lagos Nights.mp3');
    expect(songDownloadName('A/B "C"', '', 'x.wav')).toBe('AB C.wav');
    expect(songDownloadName('', '', 'noext')).toBe('song.mp3');
  });
  it('says the sale and the sales in plain sentences', () => {
    expect(saleLine(50_000, 12)).toBe('On sale for ₦500 · 12 sold');
    expect(salesSentence(12, 600_000)).toEqual({ title: '12 fans bought it', body: '₦6,000 went to your bank. Urganize took nothing.' });
    expect(salesSentence(1, 50_000).title).toBe('1 fan bought it');
    expect(salesSentence(0, 0).title).toBe('No sales yet');
    expect(priceBreakdown(50_000, 800, 'Dorian')).toBe('₦500 goes to Dorian, ₦8 is the card fee');
    expect(priceBreakdown(50_000, 0, '')).toBe('₦500 goes to the artist');
  });
  it('keeps the floor at ₦200', () => {
    expect(SONG_PRICE_MIN_KOBO).toBe(20_000);
  });
});

describe('previewTimeLabel', () => {
  it('counts whole seconds against the preview length', () => {
    expect(previewTimeLabel(0)).toBe('0:00 of 0:30');
    expect(previewTimeLabel(12.9)).toBe('0:12 of 0:30');
    expect(previewTimeLabel(65, 90)).toBe('1:05 of 1:30');
  });
  it('never goes below zero or past the end', () => {
    expect(previewTimeLabel(-3)).toBe('0:00 of 0:30');
    expect(previewTimeLabel(31)).toBe('0:30 of 0:30');
    expect(previewTimeLabel(Number.NaN)).toBe('0:00 of 0:30');
  });
});
