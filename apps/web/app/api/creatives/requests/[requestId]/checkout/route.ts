import { NextRequest, NextResponse } from 'next/server';
import { buildPaystackSplit } from '@/lib/pitch-payments';
import {
  createPaystackSplit,
  initializePaystackTransaction,
  isPaystackConfigured,
  paystackSplitMode,
} from '@/lib/paystack-server';
import { generateCreativeReference, isPayWindowOver } from '@/lib/creative-portal';
import { CREATIVE_REQUESTS_TABLE, planCreativeSplit } from '@/lib/creative-portal-server';
import { flagOffResponse, isCreativeJobsEnabled, loadTeamRequest, requireTeamUser } from '../../../_shared';

// POST /api/creatives/requests/<id>/checkout — the team pays to start.
//
// Pay at once (founder call on #1507): the charge is split on the server, a
// flat share straight to the creative's Paystack subaccount (their 80%, less
// anything they owe from a missed job) with bearer 'account' so Urganize pays
// Paystack's fee from its 20%.
//
// The job is CLAIMED before Paystack is called (checkout_started_at, in a
// conditional update), so two taps on Pay open one transaction. The split is
// written on the job at the same moment, so the webhook settles exactly what
// Paystack was told.

export const dynamic = 'force-dynamic';

function appBase(request: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  return (configured || new URL(request.url).origin).replace(/\/$/, '');
}

export async function POST(request: NextRequest, context: { params: Promise<{ requestId: string }> }) {
  if (!isCreativeJobsEnabled()) return flagOffResponse();
  const auth = await requireTeamUser(request);
  if ('error' in auth && auth.error) return auth.error;
  const { user, adminClient } = auth;
  const { requestId } = await context.params;

  if (!isPaystackConfigured()) {
    return NextResponse.json({ error: 'Payments are not available right now. Try again later.' }, { status: 503 });
  }

  const loaded = await loadTeamRequest(adminClient, user, requestId, true);
  if ('error' in loaded) return loaded.error;
  const row = loaded.row;

  if (row.status === 'paid' || row.status === 'delivered' || row.status === 'approved') {
    return NextResponse.json({ error: 'This job is already paid.', code: 'already_paid' }, { status: 409 });
  }
  if (row.status !== 'picked' || !row.creative_user_id) {
    return NextResponse.json({ error: 'Nobody has picked this job yet.' }, { status: 409 });
  }
  if (row.checkout_started_at && row.authorization_url) {
    return NextResponse.json({ authorizationUrl: String(row.authorization_url) });
  }
  if (isPayWindowOver(String(row.pay_by || ''))) {
    return NextResponse.json(
      { error: 'The 24 hours to pay have passed, so this job is going back on the list.' },
      { status: 409 }
    );
  }

  const email = String(user.email || '').trim().toLowerCase();
  if (!email) return NextResponse.json({ error: 'Add an email to your account before you pay.' }, { status: 400 });

  const budgetKobo = Number(row.budget_kobo) || 0;
  const plan = await planCreativeSplit(adminClient, String(row.creative_user_id), budgetKobo);
  if (!plan.ok) return NextResponse.json({ error: plan.error }, { status: 409 });

  const reference = generateCreativeReference();
  const startedAt = new Date().toISOString();
  const { data: claimed, error: claimError } = await adminClient
    .from(CREATIVE_REQUESTS_TABLE)
    .update({
      checkout_started_at: startedAt,
      paystack_reference: reference,
      checkout_payout_account_id: plan.payoutAccountId,
      checkout_subaccount_code: plan.subaccountCode,
      checkout_share_kobo: plan.splitShareKobo,
      checkout_recovery_kobo: plan.recoveryKobo,
    })
    .eq('id', requestId)
    .eq('status', 'picked')
    .is('checkout_started_at', null)
    .select('id')
    .maybeSingle();
  if (claimError) return NextResponse.json({ error: 'Could not open the payment page. Try again.' }, { status: 500 });
  if (!claimed) return NextResponse.json({ error: 'Opening the payment page. Try again in a moment.' }, { status: 409 });

  const undo = async (message: string) => {
    // Put the job back with no reference, so the next attempt mints a new one
    // and can never collide with a transaction Paystack half made.
    await adminClient
      .from(CREATIVE_REQUESTS_TABLE)
      .update({ checkout_started_at: null, paystack_reference: null })
      .eq('id', requestId)
      .eq('paystack_reference', reference)
      .is('authorization_url', null);
    console.error('[creatives/checkout] could not open Paystack', message);
    return NextResponse.json({ error: 'Could not open the payment page. Try again.' }, { status: 502 });
  };

  const split = buildPaystackSplit([
    { subaccount_code: plan.subaccountCode, split_share_kobo: plan.splitShareKobo },
  ]);
  let splitCode: string | null = null;
  if (split && paystackSplitMode() === 'split_code') {
    const created = await createPaystackSplit({ name: `Urganize creative job ${reference}`, split });
    if (!created.ok) return undo(created.message);
    splitCode = created.data.splitCode;
  }

  const base = appBase(request);
  const releaseId = row.release_id ? String(row.release_id) : '';
  const back = releaseId ? `${base}/dashboard/creatives?release=${releaseId}` : `${base}/dashboard/creatives`;
  const initialized = await initializePaystackTransaction({
    email,
    amountKobo: budgetKobo,
    reference,
    callbackUrl: back,
    metadata: {
      source: 'creative_job',
      request_id: requestId,
      team_id: row.workspace_id ?? null,
      release_id: releaseId || null,
      cancel_action: back,
    },
    split: splitCode ? null : split,
    splitCode,
  });
  if (!initialized.ok) return undo(initialized.message);

  await adminClient
    .from(CREATIVE_REQUESTS_TABLE)
    .update({ authorization_url: initialized.data.authorizationUrl })
    .eq('id', requestId)
    .eq('paystack_reference', reference);

  return NextResponse.json({ authorizationUrl: initialized.data.authorizationUrl, reference });
}
