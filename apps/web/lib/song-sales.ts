// Direct to fan (issue #1544): the pure rules. No database, no network.
//
// An artist sets a price on a song. A fan pays once on the song's own buy page
// (no account) and downloads the MP3. Founder decisions (5 Dec 2026):
//   - the lowest price is ₦200, naira only;
//   - Paystack's card fee is added ON TOP for the fan, so the artist gets the
//     whole price;
//   - Urganize takes 0% at launch, but the split is built to take a cut later
//     (SONG_SALE_COMMISSION_BPS);
//   - the download works SONG_DOWNLOAD_LIMIT times over SONG_DOWNLOAD_DAYS days,
//     and the same link is emailed.
//
// Every rule that decides money lives here so it is tested and the routes stay
// thin.

import { formatNaira, nairaToKobo } from './money';

export { formatNaira, nairaToKobo };

/** ₦200, the founder's floor: low enough for a single, high enough that the
 *  card fee does not eat it. */
export const SONG_PRICE_MIN_KOBO = 20_000;
/** ₦50,000. A typo guard, not a business rule. */
export const SONG_PRICE_MAX_KOBO = 5_000_000;

/** Urganize's cut of each sale, in basis points. 0 is the launch offer. */
export const SONG_SALE_COMMISSION_BPS = 0;

/** Paystack's local card rate: 1.5%, plus ₦100 from ₦2,500, capped at ₦2,000. */
export const PAYSTACK_LOCAL_RATE_BPS = 150;
export const PAYSTACK_FLAT_KOBO = 10_000;
export const PAYSTACK_FLAT_FROM_KOBO = 250_000;
export const PAYSTACK_FEE_CAP_KOBO = 200_000;

export const SONG_DOWNLOAD_LIMIT = 5;
export const SONG_DOWNLOAD_DAYS = 30;

/** How long the 30-second preview plays on the buy page. */
export const SONG_PREVIEW_SECONDS = 30;

export const SONG_SALE_REFERENCE_PREFIX = 'urgsong-';

export type PriceCheck = { ok: true } | { ok: false; error: string };

export function validateSongPrice(kobo: number): PriceCheck {
  if (!Number.isInteger(kobo) || kobo <= 0) return { ok: false, error: 'Enter a price in naira.' };
  if (kobo < SONG_PRICE_MIN_KOBO) return { ok: false, error: `The lowest price is ${formatNaira(SONG_PRICE_MIN_KOBO)}.` };
  if (kobo > SONG_PRICE_MAX_KOBO) return { ok: false, error: `The highest price is ${formatNaira(SONG_PRICE_MAX_KOBO)}.` };
  if (kobo % 100 !== 0) return { ok: false, error: 'Use whole naira, no kobo.' };
  return { ok: true };
}

/** What Paystack takes from a local card charge of `totalKobo`. */
export function paystackLocalFeeKobo(totalKobo: number): number {
  const percent = Math.ceil((totalKobo * PAYSTACK_LOCAL_RATE_BPS) / 10_000);
  const flat = totalKobo >= PAYSTACK_FLAT_FROM_KOBO ? PAYSTACK_FLAT_KOBO : 0;
  return Math.min(PAYSTACK_FEE_CAP_KOBO, percent + flat);
}

/**
 * What the fan pays so that, after Paystack's fee, the whole price is left.
 *
 * INVARIANT (tested across every price): total - fee(total) >= price, and the
 * total is the smallest whole-naira amount for which that holds. Rounded UP to
 * whole naira so the fan never sees kobo.
 */
export function chargeForPrice(priceKobo: number): { totalKobo: number; feeKobo: number } {
  // Start near the answer (the fee is about 1.5% of the total), then step up
  // until the fee is covered and back down while one naira less still covers
  // it. The fee only grows with the total, so the result is the smallest
  // whole-naira total that leaves the whole price, in a handful of steps.
  const floor = Math.ceil(priceKobo / 100) * 100;
  let total = Math.max(floor, Math.ceil(priceKobo / 0.985 / 100) * 100);
  const covers = (amount: number) => amount - paystackLocalFeeKobo(amount) >= priceKobo;
  for (let step = 0; step < 5000 && !covers(total); step += 1) total += 100;
  while (total - 100 >= floor && covers(total - 100)) total -= 100;
  return { totalKobo: total, feeKobo: total - priceKobo };
}

/** How the price itself splits. The card fee is not part of it. */
export function splitSongPrice(
  priceKobo: number,
  commissionBps: number = SONG_SALE_COMMISSION_BPS
): { artistShareKobo: number; platformFeeKobo: number } {
  const platformFeeKobo = Math.floor((priceKobo * commissionBps) / 10_000);
  return { artistShareKobo: priceKobo - platformFeeKobo, platformFeeKobo };
}

export function generateSongSaleReference(): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      : Math.random().toString(36).slice(2, 22);
  return `${SONG_SALE_REFERENCE_PREFIX}${random}`;
}

export function isSongSaleReference(reference: unknown): reference is string {
  return typeof reference === 'string' && /^urgsong-[a-z0-9]{8,40}$/.test(reference);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeFanEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return null;
  return email;
}

/** "ada•••@gmail.com": enough for the artist to recognise, not to copy. */
export function maskFanEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at <= 0) return '•••';
  const local = email.slice(0, at);
  return `${local.slice(0, Math.min(3, Math.max(1, local.length - 1)))}•••${email.slice(at)}`;
}

export type DownloadState =
  | { ok: true; left: number }
  | { ok: false; reason: 'not_paid' | 'expired' | 'used_up'; message: string };

export function decideDownload(input: {
  status: string;
  downloadCount: number;
  expiresAt: string | null;
  now?: Date;
}): DownloadState {
  if (input.status !== 'paid') {
    return { ok: false, reason: 'not_paid', message: 'This purchase is not paid yet.' };
  }
  const now = (input.now ?? new Date()).getTime();
  const expires = input.expiresAt ? Date.parse(input.expiresAt) : NaN;
  if (Number.isFinite(expires) && now > expires) {
    return { ok: false, reason: 'expired', message: 'This download link has expired. Reply to the email to get a new one.' };
  }
  if (input.downloadCount >= SONG_DOWNLOAD_LIMIT) {
    return {
      ok: false,
      reason: 'used_up',
      message: 'This link has been used the most times it can be. Reply to the email to get a new one.',
    };
  }
  return { ok: true, left: SONG_DOWNLOAD_LIMIT - input.downloadCount };
}

export function downloadExpiresAt(paidAt: Date): string {
  return new Date(paidAt.getTime() + SONG_DOWNLOAD_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

/** "Dorian - Lagos Nights.mp3", safe for a Content-Disposition header. */
export function songDownloadName(title: string, artistName: string, fileName: string): string {
  const ext = (/\.([a-z0-9]{2,5})$/i.exec(fileName)?.[1] || 'mp3').toLowerCase();
  const clean = (value: string) =>
    value
      .replace(/[^\p{L}\p{N} .,'()&_-]/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80);
  const base = [clean(artistName), clean(title)].filter(Boolean).join(' - ') || 'song';
  return `${base}.${ext}`;
}

/** The line on the song once it is on sale: "On sale for ₦500 · 12 sold". */
export function saleLine(priceKobo: number, sold: number): string {
  return `On sale for ${formatNaira(priceKobo)} · ${sold} sold`;
}

/** The sales sheet's sentence. Numbers in a sentence, never a stat box. */
export function salesSentence(sold: number, earnedKobo: number): { title: string; body: string } {
  if (sold === 0) {
    return {
      title: 'No sales yet',
      body: 'Share the link with your fans. Every sale goes straight to your bank.',
    };
  }
  return {
    title: sold === 1 ? '1 fan bought it' : `${sold} fans bought it`,
    body: `${formatNaira(earnedKobo)} went to your bank. Urganize took nothing.`,
  };
}

/** The small line under the buy button: "₦500 to Dorian, ₦8 card fee". */
export function priceBreakdown(priceKobo: number, feeKobo: number, artistName: string): string {
  const who = artistName.trim() || 'the artist';
  return feeKobo > 0
    ? `${formatNaira(priceKobo)} goes to ${who}, ${formatNaira(feeKobo)} is the card fee`
    : `${formatNaira(priceKobo)} goes to ${who}`;
}

/** "0:12 of 0:30" under a playing preview. Whole seconds, never past the end. */
export function previewTimeLabel(seconds: number, length: number = SONG_PREVIEW_SECONDS): string {
  const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const at = Math.min(length, Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0)));
  return `${clock(at)} of ${clock(length)}`;
}

/** A public buy-page token: unguessable, URL-safe. */
export function isBuyToken(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(value);
}
