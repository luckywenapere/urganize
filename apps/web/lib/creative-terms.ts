/**
 * The Creative Terms (#1560): what a creative agrees to when they add the bank
 * account their job pay goes to. Shown on the bank form on My jobs, in place of
 * the Curator Terms, which are about pitches.
 *
 * ⚠️ DRAFT WORDING, written from how jobs work in the code (lib/creative-portal.ts):
 * the 20% fee, the refund two days after the due date, and the share taken back
 * from the next job. A lawyer should review it before it is relied on. When the
 * wording changes, CREATIVE_TERMS_VERSION changes with it, so the version stored
 * beside each acceptance always names the words that person agreed to.
 *
 * Pure and client-safe.
 */

import { CREATIVE_DELIVERY_GRACE_DAYS, CREATIVE_PLATFORM_FEE_BPS } from './creative-portal';
import { CURATOR_TERMS_VERSION } from './pitch-payments';
import type { TermsClause } from './pitch-payment-terms';

export const CREATIVE_TERMS_VERSION = '2026-12-05-draft';

export const ACCEPT_CREATIVE_TERMS = 'I accept the Creative Terms';

const FEE_PERCENT = CREATIVE_PLATFORM_FEE_BPS / 100;

export const CREATIVE_TERMS: { version: string; title: string; clauses: TermsClause[] } = {
  version: CREATIVE_TERMS_VERSION,
  title: 'Creative Terms',
  clauses: [
    {
      title: "What you're paid for.",
      body: 'You are paid to do the job in the brief and send the work by the due date. The team then approves it or asks for changes.',
    },
    {
      title: 'Your own work.',
      body: 'Everything you send must be your own work, or work you have the right to use. Do not send work copied from someone else.',
    },
    {
      title: 'Using the work.',
      body: 'Once the team has paid, they can use the work to promote the artist and the release. You can show it in your portfolio unless the team asks you not to.',
    },
    {
      title: 'Pay only through Urganize.',
      body: 'Do not ask a team to pay you outside Urganize for a job you found on Urganize.',
    },
    {
      title: 'How you get paid.',
      body: `Payments are processed by Paystack, a licensed payment provider. Urganize keeps ${FEE_PERCENT}% and your share goes straight to the bank account you verified. Urganize does not hold your money.`,
    },
    {
      title: 'Missed jobs.',
      body: `If you do not send the work within ${CREATIVE_DELIVERY_GRACE_DAYS} days of the due date, the team gets a full refund. We take your share back from your next job. If you leave Urganize while you still owe it, you agree to pay it back.`,
    },
    {
      title: 'Your details.',
      body: "The bank account must be in your name or your registered business's name. You are responsible for your own taxes on what you earn.",
    },
    {
      title: 'Changes.',
      body: "We can change the Urganize fee with 30 days' notice. Jobs already paid keep the fee they were paid at.",
    },
  ],
};

/**
 * The bank form serves curators and creatives, so the bank route accepts either
 * set of terms and stores the version that was actually shown.
 */
export const PAYOUT_TERMS_VERSIONS: readonly string[] = [CURATOR_TERMS_VERSION, CREATIVE_TERMS_VERSION];

export function isPayoutTermsVersion(value: unknown): value is string {
  return typeof value === 'string' && PAYOUT_TERMS_VERSIONS.includes(value);
}
