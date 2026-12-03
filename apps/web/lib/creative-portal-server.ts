// SERVER ONLY. The creative portal (issue #1507): money and the sweeps.
//
// Pay at once, the curator-pitch model (founder call on #1507): the team's
// payment splits straight to the creative's Paystack subaccount when it
// clears. Urganize keeps 20% and pays Paystack's fee. A job not delivered two
// days after its due date is refunded to the team in full, and because the
// creative's share has usually reached their bank already, it becomes a
// recovery taken off their next paid job.
//
// The pure rules live in lib/creative-portal.ts. This file is the I/O around
// them and borrows the pitch payments plumbing where it is generic: the
// payment_events dedupe table, the founder alert and the user notice.

import type { SupabaseClient } from '@supabase/supabase-js';
import {
  CREATIVE_REQUEST_CREATIVE_COLUMNS,
  CREATIVE_KIND_LABELS,
  allocateRecovery,
  applyRecovery,
  formatDueDate,
  isCreativeKind,
  isCreativeReference,
  isDeliveryMissed,
  isPayWindowOver,
  normalizeKinds,
  splitCreativeBudget,
  type CreativeKind,
} from './creative-portal';
import { formatNaira } from './money';
import { MAX_REFUND_ATTEMPTS } from './pitch-payments';
import {
  alertFounderPitchPayments,
  finishPaymentEvent,
  notifyUser,
  recordPaymentEvent,
} from './pitch-payments-server';
import { createPaystackRefund, listPaystackRefunds, verifyPaystackTransaction } from './paystack-server';

export const CREATIVE_APPLICATIONS_TABLE = 'creative_applications';
export const CREATIVE_PROFILES_TABLE = 'creative_profiles';
export const CREATIVE_REQUESTS_TABLE = 'creative_requests';
export const CREATIVE_PAYMENTS_TABLE = 'creative_job_payments';
export const CREATIVE_RECOVERIES_TABLE = 'creative_recoveries';
const PAYOUT_ACCOUNTS_TABLE = 'curator_payout_accounts';

/** A checkout opened within this long keeps a picked job held past its pay-by
 *  time, so a team on the Paystack page is never pulled out from under. */
export const CHECKOUT_HOLD_MS = 60 * 60 * 1000;

const CREATIVE_FOOTNOTE = 'You are getting this because you take jobs on Urganize.';
const TEAM_FOOTNOTE = 'You are getting this because your team posted a job on Urganize.';

// ─── profiles ────────────────────────────────────────────────────────────────

export type CreativeProfile = {
  userId: string;
  kinds: CreativeKind[];
  workUrl: string | null;
  minPriceKobo: number | null;
  paused: boolean;
};

export async function loadCreativeProfile(
  admin: SupabaseClient,
  userId: string
): Promise<{ error: string } | { profile: CreativeProfile | null }> {
  const { data, error } = await admin
    .from(CREATIVE_PROFILES_TABLE)
    .select('user_id,kinds,work_url,min_price_kobo,paused_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) return { error: error.message };
  if (!data) return { profile: null };
  const row = data as Record<string, unknown>;
  return {
    profile: {
      userId: String(row.user_id),
      kinds: normalizeKinds(row.kinds),
      workUrl: typeof row.work_url === 'string' ? row.work_url : null,
      minPriceKobo: Number(row.min_price_kobo) || null,
      paused: Boolean(row.paused_at),
    },
  };
}

/**
 * The join route calls this once the curator invite is consumed: if the invite
 * came from an approved creative application, the account becomes a creative.
 * Idempotent (an upsert), so the join's resume path can call it again.
 */
export async function seedCreativeProfileFromInvite(
  admin: SupabaseClient,
  inviteId: string,
  userId: string
): Promise<{ seeded: boolean; error?: string }> {
  const { data, error } = await admin
    .from(CREATIVE_APPLICATIONS_TABLE)
    .select('id,kinds,work_url,min_price_kobo')
    .eq('invite_id', inviteId)
    .eq('status', 'approved')
    .limit(1)
    .maybeSingle();
  if (error) return { seeded: false, error: error.message };
  if (!data) return { seeded: false };
  const row = data as Record<string, unknown>;
  const kinds = normalizeKinds(row.kinds);
  if (!kinds.length) return { seeded: false };
  const { error: upsertError } = await admin.from(CREATIVE_PROFILES_TABLE).upsert(
    {
      user_id: userId,
      application_id: String(row.id),
      kinds,
      work_url: typeof row.work_url === 'string' ? row.work_url : null,
      min_price_kobo: Number(row.min_price_kobo) || null,
    },
    { onConflict: 'user_id', ignoreDuplicates: true }
  );
  if (upsertError) return { seeded: false, error: upsertError.message };
  return { seeded: true };
}

/** The creative's current bank account, when money can be routed to it. */
export async function loadActivePayout(
  admin: SupabaseClient,
  userId: string
): Promise<{ id: string; subaccountCode: string } | null> {
  const { data } = await admin
    .from(PAYOUT_ACCOUNTS_TABLE)
    .select('id,paystack_subaccount_code,status')
    .eq('curator_user_id', userId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const row = data as Record<string, unknown> | null;
  const code = String(row?.paystack_subaccount_code || '');
  if (!row || !code) return null;
  return { id: String(row.id), subaccountCode: code };
}

/** What a creative still owes from missed jobs. Fails toward zero on a read
 *  error: a missed recovery is a few naira for a human to put right, a wrong
 *  one cuts a creative's pay. */
export async function loadOwedKobo(admin: SupabaseClient, userId: string): Promise<number> {
  const { data, error } = await admin
    .from(CREATIVE_RECOVERIES_TABLE)
    .select('owed_kobo,recovered_kobo')
    .eq('creative_user_id', userId)
    .eq('status', 'open');
  if (error) return 0;
  return ((data || []) as Array<Record<string, unknown>>).reduce(
    (sum, row) => sum + Math.max(0, (Number(row.owed_kobo) || 0) - (Number(row.recovered_kobo) || 0)),
    0
  );
}

export async function countActiveJobs(admin: SupabaseClient, userId: string): Promise<number> {
  const { count } = await admin
    .from(CREATIVE_REQUESTS_TABLE)
    .select('id', { count: 'exact', head: true })
    .eq('creative_user_id', userId)
    .in('status', ['picked', 'paid', 'delivered']);
  return count ?? 0;
}

// ─── notices ─────────────────────────────────────────────────────────────────

function kindLabel(kind: unknown): string {
  return isCreativeKind(kind) ? CREATIVE_KIND_LABELS[kind] : 'Job';
}

function jobName(row: Record<string, unknown>): string {
  const title = String(row.release_title || '').trim();
  return title ? `${kindLabel(row.kind)} for ${title}` : kindLabel(row.kind);
}

export async function noticeToTeam(
  admin: SupabaseClient,
  row: Record<string, unknown>,
  notice: { title: string; body: string; trigger: string; dedupe: string }
): Promise<void> {
  const releaseId = String(row.release_id || '');
  await notifyUser(admin, String(row.created_by || row.owner_user_id || '') || null, {
    title: notice.title,
    body: notice.body,
    path: releaseId ? `/dashboard/creatives?release=${releaseId}` : '/dashboard/creatives',
    tag: `creative-${String(row.id)}`,
    trigger: notice.trigger,
    ctaLabel: 'Open the job',
    footnote: TEAM_FOOTNOTE,
    dedupeKey: `${notice.trigger}:${notice.dedupe}`,
  });
}

export async function noticeToCreative(
  admin: SupabaseClient,
  row: Record<string, unknown>,
  notice: { title: string; body: string; trigger: string; dedupe: string; quote?: string }
): Promise<void> {
  await notifyUser(admin, String(row.creative_user_id || '') || null, {
    title: notice.title,
    body: notice.body,
    path: '/curator/jobs',
    tag: `creative-${String(row.id)}`,
    trigger: notice.trigger,
    ctaLabel: 'Open my jobs',
    quote: notice.quote,
    footnote: CREATIVE_FOOTNOTE,
    dedupeKey: `${notice.trigger}:${notice.dedupe}`,
  });
}

// ─── settling a charge ───────────────────────────────────────────────────────

export type CreativeSettleOutcome =
  | { state: 'paid' | 'already_paid' }
  | { state: 'not_found' }
  | { state: 'pending' }
  | { state: 'needs_review'; reason: string }
  | { state: 'error'; message: string; transient: boolean };

const SETTLE_COLUMNS = `${CREATIVE_REQUEST_CREATIVE_COLUMNS},release_id,owner_user_id,workspace_id,created_by,creative_name,paystack_reference,checkout_payout_account_id,checkout_subaccount_code,checkout_share_kobo,checkout_recovery_kobo`;

/**
 * The only thing that marks a job paid. Called by the webhook and by the page
 * the team lands on after Paystack, whichever is first; the second finds it
 * already paid. Paystack is asked whether the money arrived: a webhook body is
 * a claim, this is the confirmation.
 */
export async function settleCreativeCheckout(
  admin: SupabaseClient,
  reference: string,
  source: 'webhook' | 'callback'
): Promise<CreativeSettleOutcome> {
  if (!isCreativeReference(reference)) return { state: 'not_found' };

  const { data: existing } = await admin
    .from(CREATIVE_PAYMENTS_TABLE)
    .select('id')
    .eq('paystack_reference', reference)
    .maybeSingle();
  if (existing) return { state: 'already_paid' };

  const verified = await verifyPaystackTransaction(reference);
  if (!verified.ok) {
    return { state: 'error', message: verified.message, transient: Boolean(verified.transient) };
  }
  if (verified.data.status !== 'success') return { state: 'pending' };

  const { data: found, error } = await admin
    .from(CREATIVE_REQUESTS_TABLE)
    .select(SETTLE_COLUMNS)
    .eq('paystack_reference', reference)
    .maybeSingle();
  if (error) return { state: 'error', message: error.message, transient: true };

  const row = found as Record<string, unknown> | null;
  const budgetKobo = Number(row?.budget_kobo) || 0;

  const review = async (reason: string): Promise<CreativeSettleOutcome> => {
    await alertFounderPitchPayments(admin, {
      kind: 'creative_payment_needs_review',
      subject: 'A creative job payment needs you',
      headline: `Paystack took a payment for a creative job we could not match (${reason}). Check it and refund the team by hand if it should not stand.`,
      facts: [
        ['Reference', reference],
        ['Amount', formatNaira(verified.data.requestedAmountKobo)],
        ['Reason', reason],
      ],
      metadata: { reference, reason, source },
      workspaceId: row ? String(row.workspace_id || '') || null : null,
    });
    return { state: 'needs_review', reason };
  };

  if (!row) return review('no job holds this reference');
  if (row.status !== 'picked') return review(`the job is ${String(row.status)}`);
  if (verified.data.currency && verified.data.currency !== 'NGN') return review('not paid in naira');
  if (verified.data.requestedAmountKobo !== budgetKobo) return review('the amount does not match the budget');

  const { creativeShareKobo, platformFeeKobo } = splitCreativeBudget(budgetKobo);
  const recoveryKobo = Math.min(creativeShareKobo, Math.max(0, Number(row.checkout_recovery_kobo) || 0));
  const paidAt = verified.data.paidAt || new Date().toISOString();

  // Claim the job first: the conditional update is what stops a webhook and a
  // callback racing each other into two payment rows.
  const { data: claimed, error: claimError } = await admin
    .from(CREATIVE_REQUESTS_TABLE)
    .update({ status: 'paid', paid_at: paidAt, pay_by: null })
    .eq('id', String(row.id))
    .eq('status', 'picked')
    .eq('paystack_reference', reference)
    .select('id')
    .maybeSingle();
  if (claimError) return { state: 'error', message: claimError.message, transient: true };
  if (!claimed) return { state: 'already_paid' };

  const { error: insertError } = await admin.from(CREATIVE_PAYMENTS_TABLE).insert({
    request_id: String(row.id),
    creative_user_id: String(row.creative_user_id),
    payer_user_id: String(row.created_by || row.owner_user_id),
    payout_account_id: row.checkout_payout_account_id ? String(row.checkout_payout_account_id) : null,
    paystack_subaccount_code: row.checkout_subaccount_code ? String(row.checkout_subaccount_code) : null,
    price_kobo: budgetKobo,
    creative_share_kobo: creativeShareKobo,
    platform_fee_kobo: platformFeeKobo,
    recovery_applied_kobo: recoveryKobo,
    paystack_fee_kobo: verified.data.feesKobo,
    paystack_transaction_id: verified.data.transactionId,
    paystack_reference: reference,
    status: 'paid',
    paid_at: paidAt,
    kind: String(row.kind || ''),
    release_title: String(row.release_title || ''),
    artist_name: String(row.artist_name || ''),
    creative_name: String(row.creative_name || ''),
  });
  if (insertError) {
    // The job says paid and the money arrived; a missing money row is for a
    // human, not a reason to undo the job.
    console.error('[creative-portal] payment row failed', insertError.message);
    await review('the payment record could not be saved');
    return { state: 'paid' };
  }

  if (recoveryKobo > 0) await applyRecoveryToDebts(admin, String(row.creative_user_id), recoveryKobo);

  await noticeToCreative(admin, row, {
    title: 'The team paid. You can start.',
    body: `${jobName(row)} is paid. Deliver by ${formatDueDate(String(row.due_on))}. Your share goes to your bank.`,
    trigger: 'creative_job_paid',
    dedupe: String(row.id),
  });
  return { state: 'paid' };
}

async function applyRecoveryToDebts(admin: SupabaseClient, userId: string, amountKobo: number): Promise<void> {
  const { data } = await admin
    .from(CREATIVE_RECOVERIES_TABLE)
    .select('id,owed_kobo,recovered_kobo')
    .eq('creative_user_id', userId)
    .eq('status', 'open')
    .order('created_at', { ascending: true });
  const changes = allocateRecovery(
    amountKobo,
    ((data || []) as Array<Record<string, unknown>>).map((row) => ({
      id: String(row.id),
      owedKobo: Number(row.owed_kobo) || 0,
      recoveredKobo: Number(row.recovered_kobo) || 0,
    }))
  );
  const now = new Date().toISOString();
  for (const change of changes) {
    await admin
      .from(CREATIVE_RECOVERIES_TABLE)
      .update({
        recovered_kobo: change.recoveredKobo,
        ...(change.cleared ? { status: 'cleared', cleared_at: now } : {}),
      })
      .eq('id', change.id);
  }
}

// ─── webhook entry points ────────────────────────────────────────────────────

export async function handleCreativeChargeEvent(
  admin: SupabaseClient,
  data: Record<string, unknown>
): Promise<{ status: number; body: Record<string, unknown> }> {
  const reference = String(data.reference || '');
  const recorded = await recordPaymentEvent(admin, 'charge.success', data);
  if (recorded.alreadyProcessed) {
    return { status: 200, body: { received: true, matched: 'creative_checkout', duplicate: true } };
  }
  const outcome = await settleCreativeCheckout(admin, reference, 'webhook');
  if (outcome.state === 'error' && outcome.transient) {
    await finishPaymentEvent(admin, recorded.id, outcome.message);
    return { status: 500, body: { error: 'Could not settle the creative job. Please redeliver.' } };
  }
  await finishPaymentEvent(admin, recorded.id, outcome.state === 'error' ? outcome.message : null);
  return { status: 200, body: { received: true, matched: 'creative_checkout', state: outcome.state } };
}

/** refund.processed / refund.failed on a creative job. One job per charge, so
 *  the reference alone finds the payment. */
export async function handleCreativeRefundEvent(
  admin: SupabaseClient,
  event: string,
  data: Record<string, unknown>
): Promise<{ status: number; body: Record<string, unknown> }> {
  const reference = String(data.transaction_reference || data.reference || '');
  const recorded = await recordPaymentEvent(admin, event, data);
  if (recorded.alreadyProcessed) return { status: 200, body: { received: true, event, duplicate: true } };

  if (event === 'refund.processed') {
    await admin
      .from(CREATIVE_PAYMENTS_TABLE)
      .update({ status: 'refunded', refunded_at: new Date().toISOString(), refund_last_error: null })
      .eq('paystack_reference', reference)
      .in('status', ['refund_pending', 'refund_failed']);
  } else if (event === 'refund.failed') {
    const { data: flipped } = await admin
      .from(CREATIVE_PAYMENTS_TABLE)
      .update({ status: 'refund_failed', refund_last_error: 'Paystack reported the refund failed.' })
      .eq('paystack_reference', reference)
      .eq('status', 'refund_pending')
      .select('price_kobo,release_title,creative_name')
      .maybeSingle();
    if (flipped) {
      const row = flipped as Record<string, unknown>;
      await alertFounderPitchPayments(admin, {
        kind: 'creative_refund_failed',
        subject: 'Creative job refund failed',
        headline:
          'Paystack says a refund for a missed creative job failed. The team has not been paid back. Refund them by hand.',
        facts: [
          ['Reference', reference],
          ['Amount', formatNaira(Number(row.price_kobo) || 0)],
          ['Rollout', String(row.release_title || '')],
          ['Creative', String(row.creative_name || '')],
        ],
        metadata: { reference, event },
      });
    }
  }
  await finishPaymentEvent(admin, recorded.id);
  return { status: 200, body: { received: true, event, matched: 'creative_checkout' } };
}

// ─── refunds ─────────────────────────────────────────────────────────────────

/**
 * Refund one job in full. A retry reads Paystack first, so an earlier attempt
 * that reached Paystack but failed to save is adopted, never repeated.
 */
export async function requestCreativeRefund(
  admin: SupabaseClient,
  payment: { id: string; price_kobo: number; paystack_reference: string; refund_attempts: number; paystack_refund_id: number | null }
): Promise<{ ok: boolean; error?: string }> {
  if (payment.paystack_refund_id) return { ok: true };

  if (payment.refund_attempts > 0) {
    const existing = await listPaystackRefunds(payment.paystack_reference);
    if (existing.ok) {
      const found = existing.data.find((refund) => refund.id && refund.status !== 'failed');
      if (found?.id) {
        await admin
          .from(CREATIVE_PAYMENTS_TABLE)
          .update({ paystack_refund_id: found.id, refund_last_error: null })
          .eq('id', payment.id);
        return { ok: true };
      }
    } else if (existing.transient) {
      return { ok: false, error: existing.message };
    }
  }

  await admin
    .from(CREATIVE_PAYMENTS_TABLE)
    .update({ refund_attempts: payment.refund_attempts + 1 })
    .eq('id', payment.id);

  const refund = await createPaystackRefund({
    reference: payment.paystack_reference,
    amountKobo: payment.price_kobo,
    merchantNote: 'Creative job not delivered in time',
    customerNote: 'The creative did not deliver in time, so we refunded you in full.',
  });
  if (!refund.ok) {
    await admin
      .from(CREATIVE_PAYMENTS_TABLE)
      .update({ refund_last_error: refund.message.slice(0, 500) })
      .eq('id', payment.id);
    return { ok: false, error: refund.message };
  }
  await admin
    .from(CREATIVE_PAYMENTS_TABLE)
    .update({ paystack_refund_id: refund.data.refundId, refund_last_error: null })
    .eq('id', payment.id);
  return { ok: true };
}

// ─── the sweep ───────────────────────────────────────────────────────────────

export type CreativeSweepResult = { released: number; refunded: number; retried: number; errors: number };

const SWEEP_BATCH = 100;

/**
 * Runs with the pitch payments sweep every 15 minutes. Not behind a flag: a
 * refund someone is owed must happen whether or not the portal is on today.
 *
 *   1. A picked job the team did not pay for in 24 hours goes back on the list.
 *   2. A paid job never delivered, two days past its due date, is refunded.
 *   3. A refund that did not go through is tried again.
 */
export async function runCreativeSweep(admin: SupabaseClient, now: Date = new Date()): Promise<CreativeSweepResult> {
  const result: CreativeSweepResult = { released: 0, refunded: 0, retried: 0, errors: 0 };

  // 1. Unpaid picks.
  const { data: picked } = await admin
    .from(CREATIVE_REQUESTS_TABLE)
    .select(`${SETTLE_COLUMNS},checkout_started_at`)
    .eq('status', 'picked')
    .lte('pay_by', now.toISOString())
    .limit(SWEEP_BATCH);
  for (const raw of (picked || []) as Array<Record<string, unknown>>) {
    if (!isPayWindowOver(String(raw.pay_by || ''), now)) continue;
    const started = raw.checkout_started_at ? new Date(String(raw.checkout_started_at)).getTime() : 0;
    if (started && now.getTime() - started < CHECKOUT_HOLD_MS) continue;
    const { data: released } = await admin
      .from(CREATIVE_REQUESTS_TABLE)
      .update({
        status: 'open',
        creative_user_id: null,
        creative_name: '',
        picked_at: null,
        pay_by: null,
        paystack_reference: null,
        authorization_url: null,
        checkout_started_at: null,
        checkout_payout_account_id: null,
        checkout_subaccount_code: null,
        checkout_share_kobo: null,
        checkout_recovery_kobo: null,
      })
      .eq('id', String(raw.id))
      .eq('status', 'picked')
      .select('id')
      .maybeSingle();
    if (!released) continue;
    result.released += 1;
    await noticeToCreative(admin, raw, {
      title: 'The team did not pay',
      body: `${jobName(raw)} was not paid for in 24 hours, so it is off your list. Nothing is owed either way.`,
      trigger: 'creative_job_released',
      dedupe: `${String(raw.id)}:${String(raw.pay_by)}`,
    });
  }

  // 2. Missed deliveries.
  const { data: paid } = await admin
    .from(CREATIVE_REQUESTS_TABLE)
    .select(SETTLE_COLUMNS)
    .eq('status', 'paid')
    .is('delivered_at', null)
    .lte('due_on', now.toISOString().slice(0, 10))
    .limit(SWEEP_BATCH);
  for (const raw of (paid || []) as Array<Record<string, unknown>>) {
    if (!isDeliveryMissed(String(raw.due_on || ''), now)) continue;
    const { data: flipped } = await admin
      .from(CREATIVE_REQUESTS_TABLE)
      .update({ status: 'refunded', refunded_at: now.toISOString() })
      .eq('id', String(raw.id))
      .eq('status', 'paid')
      .is('delivered_at', null)
      .select('id')
      .maybeSingle();
    if (!flipped) continue;

    const { data: payment } = await admin
      .from(CREATIVE_PAYMENTS_TABLE)
      .update({ status: 'refund_pending', refund_reason: 'missed_delivery', refund_requested_at: now.toISOString() })
      .eq('request_id', String(raw.id))
      .eq('status', 'paid')
      .select('id,creative_user_id,creative_share_kobo,price_kobo,paystack_reference,refund_attempts,paystack_refund_id')
      .maybeSingle();
    if (!payment) {
      result.errors += 1;
      continue;
    }
    const pay = payment as Record<string, unknown>;
    const owed = Number(pay.creative_share_kobo) || 0;
    if (owed > 0) {
      await admin
        .from(CREATIVE_RECOVERIES_TABLE)
        .upsert(
          { creative_user_id: String(pay.creative_user_id), source_payment_id: String(pay.id), owed_kobo: owed },
          { onConflict: 'source_payment_id', ignoreDuplicates: true }
        );
    }
    const refund = await requestCreativeRefund(admin, {
      id: String(pay.id),
      price_kobo: Number(pay.price_kobo) || 0,
      paystack_reference: String(pay.paystack_reference),
      refund_attempts: Number(pay.refund_attempts) || 0,
      paystack_refund_id: pay.paystack_refund_id ? Number(pay.paystack_refund_id) : null,
    });
    if (refund.ok) result.refunded += 1;
    else result.errors += 1;

    await noticeToTeam(admin, raw, {
      title: 'Refunded: the job was not delivered',
      body: `${jobName(raw)} was not delivered in time, so we are refunding your ${formatNaira(Number(raw.budget_kobo) || 0)} in full. You can post it again.`,
      trigger: 'creative_job_refunded_team',
      dedupe: String(raw.id),
    });
    await noticeToCreative(admin, raw, {
      title: 'A job was refunded',
      body: `${jobName(raw)} was not delivered by the due date, so the team got its money back. Your share of it comes off your next job.`,
      trigger: 'creative_job_refunded_creative',
      dedupe: String(raw.id),
    });
  }

  // 3. Retries.
  const { data: pending } = await admin
    .from(CREATIVE_PAYMENTS_TABLE)
    .select('id,price_kobo,paystack_reference,refund_attempts,paystack_refund_id')
    .eq('status', 'refund_pending')
    .is('paystack_refund_id', null)
    .lt('refund_attempts', MAX_REFUND_ATTEMPTS)
    .limit(SWEEP_BATCH);
  for (const raw of (pending || []) as Array<Record<string, unknown>>) {
    const refund = await requestCreativeRefund(admin, {
      id: String(raw.id),
      price_kobo: Number(raw.price_kobo) || 0,
      paystack_reference: String(raw.paystack_reference),
      refund_attempts: Number(raw.refund_attempts) || 0,
      paystack_refund_id: null,
    });
    result.retried += 1;
    if (!refund.ok) result.errors += 1;
  }

  return result;
}

/** The split for a checkout: the creative's share less what they owe. */
export async function planCreativeSplit(
  admin: SupabaseClient,
  creativeUserId: string,
  budgetKobo: number
): Promise<
  | { ok: false; error: string }
  | { ok: true; payoutAccountId: string; subaccountCode: string; splitShareKobo: number; recoveryKobo: number }
> {
  const payout = await loadActivePayout(admin, creativeUserId);
  if (!payout) {
    return { ok: false, error: 'This creative cannot be paid right now. Let someone else pick it.' };
  }
  const owed = await loadOwedKobo(admin, creativeUserId);
  const { creativeShareKobo } = splitCreativeBudget(budgetKobo);
  const { recoveryKobo, splitShareKobo } = applyRecovery(creativeShareKobo, owed);
  return { ok: true, payoutAccountId: payout.id, subaccountCode: payout.subaccountCode, splitShareKobo, recoveryKobo };
}
