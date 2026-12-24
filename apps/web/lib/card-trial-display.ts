import type { BillingInterval } from '@urganize/pricing';

// What a screen shows about a card trial (#1786), apart from lib/bachs-trial.ts
// because that file reaches lib/bachs.ts and node:crypto. Imported from a
// screen, that put about 140 KB of crypto code into the phone's Home.

export type CardTrialPeriod = Extract<BillingInterval, 'monthly' | 'annual'>;

/** A card is on file and Bachs will still try to charge it. */
export function isLiveBachsStatus(status: string | null | undefined): boolean {
  return status === 'trialing' || status === 'active' || status === 'past_due';
}

/** "$19", or "$8.50" when there are cents. */
export function formatUsd(amount: number): string {
  return `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** "16 November". UTC, so the server, the email and the page print the same day. */
export function formatChargeDay(iso: string | null | undefined): string {
  const ms = Date.parse(String(iso ?? ''));
  if (!Number.isFinite(ms)) return '';
  const date = new Date(ms);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}

export function pricePerPeriod(amountUsd: number, period: CardTrialPeriod): string {
  return `${formatUsd(amountUsd)} a ${period === 'annual' ? 'year' : 'month'}`;
}
