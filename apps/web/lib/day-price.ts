// What a plan costs by the day, for the plan wall and checkout.
// Worked out from the price on the screen, never written by hand.

import { PRICING_TIERS, formatMoney, type BillingInterval, type PricingCurrencyCode, type PricingTierId } from '@urganize/pricing';

const MONTHS: Record<BillingInterval, number> = { monthly: 1, semiannual: 6, annual: 12 };

/** Compare only with something that surely costs more, so the line stays true
 *  when prices move: a bottle of Coke in Nigeria, a coffee abroad. */
const CHEAPER_THAN = {
  NGN: { below: 200, text: 'Less than a bottle of Coke.' },
  USD: { below: 1.5, text: 'Less than a coffee.' },
} as const;

/** "About ₦175 a day. Less than a bottle of Coke.", or for a plan with a roster
 *  "About ₦530 a day, ₦175 an artist." Null when there is no price. */
export function dayPriceLine(input: {
  tier: PricingTierId;
  /** What the period costs, in naira or dollars. */
  amount: number | null | undefined;
  interval: BillingInterval;
  currency: PricingCurrencyCode;
}): string | null {
  const { tier, amount, interval, currency } = input;
  if (!amount || amount <= 0 || PRICING_TIERS[tier].contactSales) return null;
  const perDay = (amount * 12) / MONTHS[interval] / 365;
  // Naira to the nearest 5, dollars to the cent: the line says "about".
  const show = (value: number) =>
    currency === 'NGN' ? formatMoney(Math.round(value / 5) * 5, 'NGN') : `$${value.toFixed(2)}`;
  const artists = PRICING_TIERS[tier].limits.artists ?? 1;
  if (artists > 1) return `About ${show(perDay)} a day, ${show(perDay / artists)} an artist.`;
  const { below, text } = CHEAPER_THAN[currency];
  return `About ${show(perDay)} a day.${perDay < below ? ` ${text}` : ''}`;
}
