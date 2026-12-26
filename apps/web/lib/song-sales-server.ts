// SERVER ONLY. Direct to fan (#1544): the I/O around lib/song-sales.ts.
//
// The money path is the creative portal's: one Paystack charge with a FLAT
// split, the artist's share straight to their subaccount, bearer 'account' so
// Urganize's side bears Paystack's fee. Here the fan pays the card fee on top,
// so what stays on Urganize's side covers that fee and nothing is lost.
//
// A purchase is settled by whichever of the webhook and the thank-you page gets
// there first; the conditional update on status is the lock, so the second
// finds it paid. Paystack is always asked whether the money arrived: a webhook
// body or a URL is a claim, the verify call is the confirmation.

import { randomBytes } from 'crypto';
import type { Db } from './supabase/database';
import {
  chargeForPrice,
  decideDownload,
  downloadExpiresAt,
  generateSongSaleReference,
  isBuyToken,
  isSongSaleReference,
  maskFanEmail,
  songDownloadName,
  splitSongPrice,
  formatNaira,
  type DownloadState,
} from './song-sales';
import {
  alertFounderPitchPayments,
  finishPaymentEvent,
  recordPaymentEvent,
} from './pitch-payments-server';
import {
  createPaystackSplit,
  initializePaystackTransaction,
  isPaystackConfigured,
  paystackSplitMode,
  verifyPaystackTransaction,
} from './paystack-server';
import { buildPaystackSplit } from './pitch-payments';
import { isArtistTakenDown } from './artist-verification-server';
import { SONG_BUCKET, SONG_FILES_TABLE, loadSongRow, songArtistId, songArtistName } from './songs/server';
import { signPhotoPath } from './profile-photo-server';
import { recordCoverColor } from './next-records';
import { sendEmail } from './email';

export const SONG_SALES_TABLE = 'song_sales';
export const SONG_PURCHASES_TABLE = 'song_purchases';
const DOWNLOAD_URL_TTL_SECONDS = 60 * 10;

type Row = Record<string, unknown>;
const text = (value: unknown) => (typeof value === 'string' ? value : value == null ? '' : String(value));

export function newBuyToken(): string {
  return randomBytes(12).toString('base64url');
}
function newDownloadToken(): string {
  return randomBytes(18).toString('base64url');
}

export function appBaseUrl(fallbackOrigin: string): string {
  return (process.env.NEXT_PUBLIC_APP_URL?.trim() || fallbackOrigin).replace(/\/$/, '');
}

// ─── the artist's side ───────────────────────────────────────────────────────

export type SaleView = {
  id: string;
  priceKobo: number;
  status: 'on' | 'off';
  buyToken: string;
};

export type SalesSummary = {
  sold: number;
  earnedKobo: number;
  recent: Array<{ email: string; paidAt: string; priceKobo: number }>;
};

export async function loadSaleForSong(admin: Db, songId: string): Promise<SaleView | null> {
  const { data } = await admin
    .from(SONG_SALES_TABLE)
    .select('id,price_kobo,status,buy_token')
    .eq('song_id', songId)
    .maybeSingle();
  const row = data as Row | null;
  if (!row) return null;
  return {
    id: text(row.id),
    priceKobo: Number(row.price_kobo) || 0,
    status: row.status === 'off' ? 'off' : 'on',
    buyToken: text(row.buy_token),
  };
}

export async function loadSalesSummary(admin: Db, saleId: string): Promise<SalesSummary> {
  const { data } = await admin
    .from(SONG_PURCHASES_TABLE)
    .select('fan_email,paid_at,price_kobo,artist_share_kobo')
    .eq('sale_id', saleId)
    .eq('status', 'paid')
    .order('paid_at', { ascending: false })
    .limit(500);
  const rows = (data || []) as Row[];
  return {
    sold: rows.length,
    earnedKobo: rows.reduce((sum, row) => sum + (Number(row.artist_share_kobo) || 0), 0),
    recent: rows.slice(0, 50).map((row) => ({
      email: maskFanEmail(text(row.fan_email)),
      paidAt: text(row.paid_at),
      priceKobo: Number(row.price_kobo) || 0,
    })),
  };
}

export type PayoutState =
  | { state: 'none' }
  | { state: 'needs_review'; bankName: string; last4: string }
  | { state: 'active'; bankName: string; last4: string; accountId: string; subaccountCode: string };

/** The seller's current bank, from the same payout table curators and creatives use. */
export async function loadPayoutState(admin: Db, userId: string): Promise<PayoutState> {
  const { data } = await admin
    .from('curator_payout_accounts')
    .select('id,bank_name,account_last4,status,paystack_subaccount_code')
    .eq('curator_user_id', userId)
    .in('status', ['pending', 'needs_review', 'active'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const row = data as Row | null;
  if (!row) return { state: 'none' };
  const bankName = text(row.bank_name);
  const last4 = text(row.account_last4);
  const code = text(row.paystack_subaccount_code);
  if (row.status === 'active' && code) {
    return { state: 'active', bankName, last4, accountId: text(row.id), subaccountCode: code };
  }
  return { state: 'needs_review', bankName, last4 };
}

/**
 * Start selling, or change the price. The payout is fixed on the row now, so a
 * later bank change by someone else never moves money already promised.
 */
export async function saveSale(
  admin: Db,
  input: { songId: string; workspaceId: string; priceKobo: number; userId: string }
): Promise<{ ok: true; sale: SaleView } | { ok: false; status: number; error: string; code?: string }> {
  const payout = await loadPayoutState(admin, input.userId);
  if (payout.state === 'none') {
    return { ok: false, status: 409, code: 'needs_bank', error: 'Add the bank where your money goes first.' };
  }
  if (payout.state === 'needs_review') {
    return {
      ok: false,
      status: 409,
      code: 'bank_review',
      error: 'We are checking your bank details. You can start selling once that is done.',
    };
  }
  const existing = await loadSaleForSong(admin, input.songId);
  const now = new Date().toISOString();
  const fields = {
    price_kobo: input.priceKobo,
    status: 'on',
    payout_user_id: input.userId,
    payout_account_id: payout.accountId,
    subaccount_code: payout.subaccountCode,
    updated_at: now,
  };
  if (existing) {
    const { error } = await admin.from(SONG_SALES_TABLE).update(fields).eq('id', existing.id);
    if (error) return { ok: false, status: 500, error: 'Could not save the price. Try again.' };
    return { ok: true, sale: { ...existing, priceKobo: input.priceKobo, status: 'on' } };
  }
  const { data, error } = await admin
    .from(SONG_SALES_TABLE)
    .insert({ ...fields, song_id: input.songId, workspace_id: input.workspaceId, buy_token: newBuyToken(), created_by: input.userId })
    .select('id,price_kobo,status,buy_token')
    .single();
  if (error || !data) {
    // Two taps at once: the second insert loses the unique race; read the winner.
    const again = await loadSaleForSong(admin, input.songId);
    if (again) return { ok: true, sale: again };
    return { ok: false, status: 500, error: 'Could not start selling. Try again.' };
  }
  const row = data as Row;
  return {
    ok: true,
    sale: { id: text(row.id), priceKobo: Number(row.price_kobo) || 0, status: 'on', buyToken: text(row.buy_token) },
  };
}

export async function setSaleStatus(admin: Db, songId: string, status: 'on' | 'off'): Promise<boolean> {
  const { error } = await admin
    .from(SONG_SALES_TABLE)
    .update({ status, updated_at: new Date().toISOString() })
    .eq('song_id', songId);
  return !error;
}

// ─── the fan's side ──────────────────────────────────────────────────────────

/** The song's art: the cover picture when there is one, and always a colour
 *  (the project's own cover colour, the one the artist sees in the app). */
export type BuyCover = { url: string | null; color: string };

export type BuyPage =
  | { state: 'missing' }
  | { state: 'off'; title: string; artistName: string; cover: BuyCover }
  | {
      state: 'on';
      title: string;
      artistName: string;
      cover: BuyCover;
      priceKobo: number;
      feeKobo: number;
      totalKobo: number;
      durationSeconds: number | null;
    };

type LoadedSale = {
  sale: Row;
  title: string;
  artistName: string;
  file: Row | null;
  cover: BuyCover;
};

/** Used when a song has no project, so there is no colour to borrow. */
export const BUY_COVER_FALLBACK_COLOR = '#1c1c1e';

/**
 * The cover of the project a song belongs to. Never fails the page: a missing
 * project, a read error or a picture that will not sign all fall back to the
 * colour alone. `sign` is a seam so tests never touch storage.
 */
export async function songCover(
  admin: Db,
  song: { recordId: string | null },
  sign: (admin: Db, path: unknown) => Promise<string | null> = signPhotoPath
): Promise<BuyCover> {
  if (!song.recordId) return { url: null, color: BUY_COVER_FALLBACK_COLOR };
  const { data, error } = await admin
    .from('projects')
    .select('artist_id,cover_path,cover_color')
    .eq('id', song.recordId)
    .maybeSingle();
  const row = (error ? null : data) as Row | null;
  if (!row) return { url: null, color: BUY_COVER_FALLBACK_COLOR };
  const color = recordCoverColor({
    artistId: text(row.artist_id),
    coverColor: row.cover_color ? text(row.cover_color) : null,
  });
  const url = row.cover_path ? await sign(admin, row.cover_path).catch(() => null) : null;
  return { url, color };
}

async function loadSaleByToken(admin: Db, token: string): Promise<LoadedSale | null> {
  if (!isBuyToken(token)) return null;
  const { data } = await admin
    .from(SONG_SALES_TABLE)
    .select('id,song_id,workspace_id,price_kobo,status,subaccount_code')
    .eq('buy_token', token)
    .maybeSingle();
  const sale = data as Row | null;
  if (!sale) return null;
  const song = await loadSongRow(admin, text(sale.song_id));
  if (!song) return null;
  // A taken-down artist sells nothing: the page, the preview and the checkout
  // all read here (#1853). Songs already bought still download.
  if (await isArtistTakenDown(admin, await songArtistId(admin, song))) return null;
  const { data: files } = await admin
    .from(SONG_FILES_TABLE)
    .select('id,audio_path,file_name,duration_seconds')
    .eq('song_id', song.id)
    .order('version_number', { ascending: false })
    .limit(1);
  const file = ((files || []) as Row[])[0] ?? null;
  const [artistName, cover] = await Promise.all([songArtistName(admin, song), songCover(admin, song)]);
  return { sale, title: song.title, artistName, file, cover };
}

export async function loadBuyPage(admin: Db, token: string): Promise<BuyPage> {
  const loaded = await loadSaleByToken(admin, token);
  if (!loaded) return { state: 'missing' };
  const { sale, title, artistName, file, cover } = loaded;
  if (sale.status !== 'on' || !file || !text(sale.subaccount_code)) return { state: 'off', title, artistName, cover };
  const priceKobo = Number(sale.price_kobo) || 0;
  const { totalKobo, feeKobo } = chargeForPrice(priceKobo);
  return {
    state: 'on',
    title,
    artistName,
    cover,
    priceKobo,
    feeKobo,
    totalKobo,
    durationSeconds: file.duration_seconds == null ? null : Number(file.duration_seconds) || null,
  };
}

/** A short signed link to the song for the 30-second preview. */
export async function previewUrl(admin: Db, token: string): Promise<string | null> {
  const loaded = await loadSaleByToken(admin, token);
  if (!loaded || loaded.sale.status !== 'on' || !loaded.file) return null;
  const { data } = await admin.storage.from(SONG_BUCKET).createSignedUrl(text(loaded.file.audio_path), 60 * 5);
  return data?.signedUrl ?? null;
}

/** Open a Paystack checkout for one purchase. The price is read here, never sent by the browser. */
export async function startCheckout(
  admin: Db,
  input: { token: string; email: string; base: string }
): Promise<{ ok: true; authorizationUrl: string } | { ok: false; status: number; error: string }> {
  if (!isPaystackConfigured()) {
    return { ok: false, status: 503, error: 'Payments are not available right now. Try again later.' };
  }
  const loaded = await loadSaleByToken(admin, input.token);
  if (!loaded) return { ok: false, status: 404, error: 'This song is not on sale.' };
  const { sale, title, artistName, file } = loaded;
  const subaccount = text(sale.subaccount_code);
  if (sale.status !== 'on' || !file || !subaccount) return { ok: false, status: 409, error: 'This song is not on sale right now.' };

  const priceKobo = Number(sale.price_kobo) || 0;
  const { totalKobo, feeKobo } = chargeForPrice(priceKobo);
  const { artistShareKobo, platformFeeKobo } = splitSongPrice(priceKobo);
  const reference = generateSongSaleReference();

  const { error: insertError } = await admin.from(SONG_PURCHASES_TABLE).insert({
    sale_id: text(sale.id),
    song_id: text(sale.song_id),
    workspace_id: text(sale.workspace_id),
    file_id: text(file.id) || null,
    fan_email: input.email,
    price_kobo: priceKobo,
    fee_kobo: feeKobo,
    total_kobo: totalKobo,
    artist_share_kobo: artistShareKobo,
    platform_fee_kobo: platformFeeKobo,
    subaccount_code: subaccount,
    paystack_reference: reference,
    song_title: title.slice(0, 200),
    artist_name: artistName.slice(0, 200),
  });
  if (insertError) return { ok: false, status: 500, error: 'Could not open the payment page. Try again.' };

  const split = buildPaystackSplit([{ subaccount_code: subaccount, split_share_kobo: artistShareKobo }]);
  let splitCode: string | null = null;
  if (split && paystackSplitMode() === 'split_code') {
    const created = await createPaystackSplit({ name: `Urganize song sale ${reference}`, split });
    if (!created.ok) return { ok: false, status: 502, error: 'Could not open the payment page. Try again.' };
    splitCode = created.data.splitCode;
  }

  const back = `${input.base}/buy/${input.token}`;
  const initialized = await initializePaystackTransaction({
    email: input.email,
    amountKobo: totalKobo,
    reference,
    callbackUrl: back,
    metadata: { source: 'song_sale', sale_id: text(sale.id), song_id: text(sale.song_id), cancel_action: back },
    split: splitCode ? null : split,
    splitCode,
  });
  if (!initialized.ok) return { ok: false, status: 502, error: 'Could not open the payment page. Try again.' };
  return { ok: true, authorizationUrl: initialized.data.authorizationUrl };
}

export type SettleOutcome =
  | { state: 'paid'; downloadToken: string; email: string; title: string }
  | { state: 'pending' }
  | { state: 'not_found' }
  | { state: 'needs_review'; reason: string }
  | { state: 'error'; message: string; transient: boolean };

const PURCHASE_COLUMNS =
  'id,sale_id,workspace_id,fan_email,price_kobo,total_kobo,status,download_token,emailed_at,song_title,artist_name,paystack_reference';

/**
 * The only thing that marks a purchase paid. Safe to run twice: a paid row is
 * returned as it is, and the conditional update means only one caller sends the
 * email.
 */
export async function settleSongPurchase(
  admin: Db,
  reference: string,
  base: string
): Promise<SettleOutcome> {
  if (!isSongSaleReference(reference)) return { state: 'not_found' };
  const { data: found, error } = await admin
    .from(SONG_PURCHASES_TABLE)
    .select(PURCHASE_COLUMNS)
    .eq('paystack_reference', reference)
    .maybeSingle();
  if (error) return { state: 'error', message: error.message, transient: true };
  const row = found as Row | null;
  if (!row) return { state: 'not_found' };
  if (row.status === 'paid' && row.download_token) {
    return { state: 'paid', downloadToken: text(row.download_token), email: text(row.fan_email), title: text(row.song_title) };
  }
  if (row.status === 'needs_review') return { state: 'needs_review', reason: 'already flagged' };

  const verified = await verifyPaystackTransaction(reference);
  if (!verified.ok) return { state: 'error', message: verified.message, transient: Boolean(verified.transient) };
  if (verified.data.status !== 'success') return { state: 'pending' };

  const totalKobo = Number(row.total_kobo) || 0;
  const mismatch =
    verified.data.currency && verified.data.currency !== 'NGN'
      ? 'not paid in naira'
      : verified.data.requestedAmountKobo !== totalKobo
        ? 'the amount does not match the price'
        : null;
  if (mismatch) {
    await admin.from(SONG_PURCHASES_TABLE).update({ status: 'needs_review' }).eq('id', text(row.id)).eq('status', 'pending');
    await alertFounderPitchPayments(admin, {
      kind: 'song_sale_needs_review',
      subject: 'A song sale needs you',
      headline: `Paystack took a song payment we could not match (${mismatch}). Check it and refund the fan by hand if it should not stand.`,
      facts: [
        ['Reference', reference],
        ['Song', text(row.song_title)],
        ['Amount', formatNaira(verified.data.requestedAmountKobo)],
      ],
      metadata: { reference, mismatch },
      workspaceId: text(row.workspace_id) || null,
    });
    return { state: 'needs_review', reason: mismatch };
  }

  const paidAt = verified.data.paidAt ? new Date(verified.data.paidAt) : new Date();
  const downloadToken = newDownloadToken();
  const { data: claimed, error: claimError } = await admin
    .from(SONG_PURCHASES_TABLE)
    .update({
      status: 'paid',
      paid_at: paidAt.toISOString(),
      download_token: downloadToken,
      download_expires_at: downloadExpiresAt(paidAt),
      paystack_fee_kobo: verified.data.feesKobo,
    })
    .eq('id', text(row.id))
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();
  if (claimError) return { state: 'error', message: claimError.message, transient: true };
  if (!claimed) {
    // Someone else settled it between our read and our update: read theirs.
    const { data: again } = await admin.from(SONG_PURCHASES_TABLE).select(PURCHASE_COLUMNS).eq('id', text(row.id)).maybeSingle();
    const won = again as Row | null;
    if (won?.status === 'paid' && won.download_token) {
      return { state: 'paid', downloadToken: text(won.download_token), email: text(won.fan_email), title: text(won.song_title) };
    }
    return { state: 'pending' };
  }

  const sent = await sendEmail(admin, {
    templateId: 'song_purchase',
    to: text(row.fan_email),
    props: {
      songTitle: text(row.song_title),
      artistName: text(row.artist_name),
      downloadUrl: `${base}/api/buy/download/${downloadToken}`,
    },
    trigger: 'song_purchased',
    dedupeKey: `song_purchase:${text(row.id)}`,
    idempotencyKey: `song-purchase-${text(row.id)}`,
  });
  if (sent.ok) {
    await admin.from(SONG_PURCHASES_TABLE).update({ emailed_at: new Date().toISOString() }).eq('id', text(row.id));
  }
  return { state: 'paid', downloadToken, email: text(row.fan_email), title: text(row.song_title) };
}

/** charge.success for a urgsong- reference, from the Paystack webhook. */
export async function handleSongSaleChargeEvent(
  admin: Db,
  data: Row,
  base: string
): Promise<{ status: number; body: Row }> {
  const recorded = await recordPaymentEvent(admin, 'charge.success', data);
  if (recorded.alreadyProcessed) return { status: 200, body: { received: true, matched: 'song_sale', duplicate: true } };
  const outcome = await settleSongPurchase(admin, text(data.reference), base);
  if (outcome.state === 'error' && outcome.transient) {
    await finishPaymentEvent(admin, recorded.id, outcome.message);
    return { status: 500, body: { error: 'Could not settle the song sale. Please redeliver.' } };
  }
  await finishPaymentEvent(admin, recorded.id, outcome.state === 'error' ? outcome.message : null);
  return { status: 200, body: { received: true, matched: 'song_sale', state: outcome.state } };
}

/**
 * Use one download. The count goes up with a conditional update on the old
 * count, so two taps at once cannot both pass the limit on one remaining use.
 */
export async function spendDownload(
  admin: Db,
  downloadToken: string
): Promise<{ ok: true; url: string } | { ok: false; status: number; message: string }> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(downloadToken)) return { ok: false, status: 404, message: 'This link does not work.' };
  const { data } = await admin
    .from(SONG_PURCHASES_TABLE)
    .select('id,status,download_count,download_expires_at,file_id,song_id,song_title,artist_name')
    .eq('download_token', downloadToken)
    .maybeSingle();
  const row = data as Row | null;
  if (!row) return { ok: false, status: 404, message: 'This link does not work.' };
  const count = Number(row.download_count) || 0;
  const decision: DownloadState = decideDownload({
    status: text(row.status),
    downloadCount: count,
    expiresAt: row.download_expires_at ? text(row.download_expires_at) : null,
  });
  if (!decision.ok) return { ok: false, status: 410, message: decision.message };

  // The version that was sold, or the newest if that file was removed since.
  let file: Row | null = null;
  if (row.file_id) {
    const { data: sold } = await admin.from(SONG_FILES_TABLE).select('audio_path,file_name').eq('id', text(row.file_id)).maybeSingle();
    file = sold as Row | null;
  }
  if (!file) {
    const { data: newest } = await admin
      .from(SONG_FILES_TABLE)
      .select('audio_path,file_name')
      .eq('song_id', text(row.song_id))
      .order('version_number', { ascending: false })
      .limit(1);
    file = ((newest || []) as Row[])[0] ?? null;
  }
  if (!file) return { ok: false, status: 410, message: 'The artist removed this song. Reply to the email and they can help.' };

  const { data: bumped } = await admin
    .from(SONG_PURCHASES_TABLE)
    .update({ download_count: count + 1 })
    .eq('id', text(row.id))
    .eq('download_count', count)
    .select('id')
    .maybeSingle();
  if (!bumped) return { ok: false, status: 409, message: 'Try the download again.' };

  const name = songDownloadName(text(row.song_title), text(row.artist_name), text(file.file_name));
  const { data: signed } = await admin.storage
    .from(SONG_BUCKET)
    .createSignedUrl(text(file.audio_path), DOWNLOAD_URL_TTL_SECONDS, { download: name });
  if (!signed?.signedUrl) return { ok: false, status: 502, message: 'Could not start the download. Try again.' };
  return { ok: true, url: signed.signedUrl };
}
