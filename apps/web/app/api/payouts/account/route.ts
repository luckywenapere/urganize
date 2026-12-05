import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedAdmin } from '@/lib/tasks-server';
import { accountNameMatches, isValidNubanAccountNumber, lastFour } from '@/lib/pitch-payments';
import { PAYOUT_ACCOUNTS_TABLE, alertFounderPitchPayments } from '@/lib/pitch-payments-server';
import { createPaystackSubaccount, resolvePaystackAccount, setPaystackSubaccountActive } from '@/lib/paystack-server';
import { SONG_SALES_TABLE, loadPayoutState } from '@/lib/song-sales-server';
import {
  PAYOUT_ACCOUNT_COLUMNS,
  consumeResolveAttempt,
  findBank,
  loadCurrentPayoutAccount,
} from '@/app/api/curator/payouts/_shared';

// Direct to fan (#1544): the bank a seller is paid into. The SAME payout table
// curators and creatives use, one current account per person, so somebody who
// is both a curator and an artist has one bank, not two.
//
// Like the curator route: the account name is resolved here, not trusted from
// the browser; a name that matches the person's profile goes live at once, one
// that does not waits for an admin, and the resolve lookup is rate limited
// because it returns a real person's name.

export const dynamic = 'force-dynamic';

/** Terms of selling songs on Urganize. Recorded with the account. */
const SONG_SELLER_TERMS_VERSION = 'song-sales-2026-12-05';

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedAdmin(request);
  if ('error' in auth) return auth.error ?? NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const payout = await loadPayoutState(auth.adminClient, auth.user.id);
  return NextResponse.json({
    payout: payout.state === 'none' ? { state: 'none' } : { state: payout.state, bankName: payout.bankName, last4: payout.last4 },
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedAdmin(request);
  if ('error' in auth) return auth.error ?? NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const admin = auth.adminClient;
  const user = auth.user;

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    payload = {};
  }
  const bankCode = typeof payload.bankCode === 'string' ? payload.bankCode.trim() : '';
  const accountNumber = typeof payload.accountNumber === 'string' ? payload.accountNumber.replace(/\s/g, '') : '';
  if (!bankCode) return NextResponse.json({ error: 'Pick your bank.' }, { status: 400 });
  if (!isValidNubanAccountNumber(accountNumber)) {
    return NextResponse.json({ error: 'Enter your 10-digit account number.' }, { status: 400 });
  }

  const bank = await findBank(admin, bankCode);
  if (!bank) return NextResponse.json({ error: 'Pick your bank from the list.' }, { status: 400 });

  const allowed = await consumeResolveAttempt(admin, user.id);
  if (!allowed.ok) return allowed.response;

  const resolved = await resolvePaystackAccount(accountNumber, bank.code);
  if (!resolved.ok) {
    return NextResponse.json(
      {
        error: resolved.transient
          ? 'Could not reach the bank right now. Try again in a minute.'
          : "We couldn't find that account. Check the number and the bank.",
      },
      { status: resolved.transient ? 502 : 404 }
    );
  }
  const accountName = resolved.data.accountName;

  const { data: profile } = await admin.from('profiles').select('name').eq('id', user.id).maybeSingle();
  const profileName = String((profile as Record<string, unknown> | null)?.name || '').trim();
  const matches = accountNameMatches(accountName, [profileName]);

  const subaccount = await createPaystackSubaccount({
    businessName: profileName || accountName,
    bankCode: bank.code,
    accountNumber,
    // The split is passed per charge as flat kobo, so this percentage is never
    // what decides a sale; 0 matches the launch offer.
    percentageCharge: 0,
    contactEmail: user.email || null,
    contactName: profileName || accountName,
  });
  if (!subaccount.ok) {
    console.error('[payouts/account] subaccount creation failed', subaccount.message);
    return NextResponse.json({ error: 'Paystack could not set up that account. Try again in a minute.' }, { status: 502 });
  }

  const previous = await loadCurrentPayoutAccount(admin, user.id);
  const previousRow = 'row' in previous ? previous.row : null;
  const now = new Date().toISOString();
  if (previousRow) {
    await admin.from(PAYOUT_ACCOUNTS_TABLE).update({ status: 'retired', retired_at: now }).eq('id', String(previousRow.id));
  }

  const status = matches ? 'active' : 'needs_review';
  const { data: inserted, error: insertError } = await admin
    .from(PAYOUT_ACCOUNTS_TABLE)
    .insert({
      curator_user_id: user.id,
      bank_code: bank.code,
      bank_name: bank.name,
      account_last4: lastFour(accountNumber),
      resolved_account_name: accountName,
      paystack_subaccount_code: subaccount.data.subaccountCode,
      status,
      terms_version: SONG_SELLER_TERMS_VERSION,
      terms_accepted_at: now,
      activated_at: matches ? now : null,
    })
    .select(PAYOUT_ACCOUNT_COLUMNS)
    .maybeSingle();
  if (insertError || !inserted) {
    if (previousRow) {
      await admin
        .from(PAYOUT_ACCOUNTS_TABLE)
        .update({ status: String(previousRow.status), retired_at: null })
        .eq('id', String(previousRow.id));
    }
    console.error('[payouts/account] could not save the payout account', insertError?.message);
    return NextResponse.json({ error: 'Could not save your bank account. Try again.' }, { status: 500 });
  }

  const previousCode = previousRow ? String(previousRow.paystack_subaccount_code || '') : '';
  if (previousCode && previousCode !== subaccount.data.subaccountCode) {
    await setPaystackSubaccountActive(previousCode, false);
  }

  // Songs already on sale follow the new bank. The old subaccount was just
  // switched off, so leaving them on it would fail every checkout. While a new
  // account waits for review, those songs pause (no subaccount = not on sale).
  await admin
    .from(SONG_SALES_TABLE)
    .update({
      payout_account_id: matches ? String((inserted as Record<string, unknown>).id) : null,
      subaccount_code: matches ? subaccount.data.subaccountCode : null,
      updated_at: now,
    })
    .eq('payout_user_id', user.id);

  if (!matches) {
    await alertFounderPitchPayments(admin, {
      kind: 'payout_needs_review',
      subject: 'Payout account to review',
      headline:
        "A seller's bank account name does not match their profile. No song money goes to it until you approve it on the admin page.",
      facts: [
        ['Profile name', profileName || 'none'],
        ['Name at the bank', accountName],
        ['Bank', `${bank.name} ending ${lastFour(accountNumber)}`],
      ],
      metadata: { userId: user.id, accountId: String((inserted as Record<string, unknown>).id) },
    });
  }

  return NextResponse.json({ payout: { state: status, bankName: bank.name, last4: lastFour(accountNumber) } }, { status: 201 });
}
