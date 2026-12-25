import { describe, expect, it } from 'vitest';
import {
  PREVIOUS_PRICE_LIST_VERSION,
  PRICE_LIST_VERSION,
  PRICING_TIERS,
  PRICING_TIER_ORDER,
  getTierPrice,
  priceListFor,
  priceListForAmount,
  type PricingTierId,
} from '@urganize/pricing';
import { quotePlanChange } from './plan-change';
import { loadPriceList, priceListPaidOn } from './referrals-server';
import { periodAmount } from './self-serve';

// The 2026-12-25 reprice (#1837): new prices for new teams, and a team that
// paid before keeps the prices it knew, at every renewal and on every plan.

const SOLD: PricingTierId[] = ['solo', 'solo_plus', 'manager', 'pro'];
const naira = (list?: typeof PRICE_LIST_VERSION | typeof PREVIOUS_PRICE_LIST_VERSION) =>
  SOLD.map((id) => [getTierPrice(id, 'monthly', list)?.amount, getTierPrice(id, 'annual', list)?.amount]);

describe('the two price lists', () => {
  it('sells new teams the new prices, yearly at ten months', () => {
    expect(naira()).toEqual([[5_300, 53_000], [12_500, 125_000], [16_100, 161_000], [41_300, 413_000]]);
  });

  it('keeps the old prices for a team that paid before', () => {
    expect(naira(PREVIOUS_PRICE_LIST_VERSION)).toEqual([[5_000, 50_000], [12_000, 120_000], [15_000, 150_000], [40_000, 400_000]]);
    expect(periodAmount('solo', 'monthly', 0, 'NGN', PREVIOUS_PRICE_LIST_VERSION)).toBe(5_000);
    // Dollar prices did not move.
    expect(periodAmount('solo', 'monthly', 0, 'USD', PREVIOUS_PRICE_LIST_VERSION)).toBe(8);
  });

  it('decides the list from whether they paid and on which list', () => {
    expect(priceListFor({ paidBefore: false, planVersion: null })).toBe(PRICE_LIST_VERSION);
    expect(priceListFor({ paidBefore: true, planVersion: PRICE_LIST_VERSION })).toBe(PRICE_LIST_VERSION);
    for (const planVersion of [PREVIOUS_PRICE_LIST_VERSION, 'legacy', null]) {
      expect(priceListFor({ paidBefore: true, planVersion })).toBe(PREVIOUS_PRICE_LIST_VERSION);
    }
  });

  it('reads the list back from the amount paid, so a renewal at the old price stays on it', () => {
    expect(priceListForAmount('solo', 'monthly', 5_000_00)).toBe(PREVIOUS_PRICE_LIST_VERSION);
    expect(priceListForAmount('solo', 'monthly', 5_300_00)).toBe(PRICE_LIST_VERSION);
    expect(priceListForAmount('solo', 'monthly', 7_500_00)).toBeNull();
    // Label costs the same on both lists, so its amount says nothing.
    expect(priceListForAmount('label', 'monthly', 100_000_00)).toBeNull();
    // No plan may cost the same as another list's price for the same period, or
    // the amount could not say which list it came from.
    for (const id of PRICING_TIER_ORDER.filter((tier) => SOLD.includes(tier) && PRICING_TIERS[tier].monthlyPrice)) {
      expect(getTierPrice(id, 'monthly')?.amount).not.toBe(getTierPrice(id, 'monthly', PREVIOUS_PRICE_LIST_VERSION)?.amount);
    }
  });
});

describe('moving up on the old list', () => {
  it('prices both plans on the list the team pays on', () => {
    const now = new Date('2027-01-01T00:00:00Z');
    const quote = quotePlanChange({
      currentPlan: 'solo',
      currentInterval: 'monthly',
      targetTier: 'manager',
      targetInterval: 'monthly',
      periodEndsAt: '2027-03-01T00:00:00Z', // more than a whole period left
      currentPaidMinorUnit: 5_000_00,
      now,
    });
    expect(quote).toMatchObject({ kind: 'upgrade', amountMinorUnit: 10_000_00 });
  });
});

describe('loadPriceList', () => {
  const admin = (tables: Record<string, { data: unknown; error: unknown }>) =>
    ({
      from: (table: string) => {
        const builder = { select: () => builder, eq: () => builder, maybeSingle: async () => tables[table] };
        return builder;
      },
    }) as never;

  it('gives a past payer the old list and a new payer the new one', async () => {
    const paid = { data: { paid_at: '2026-11-20T00:00:00Z' }, error: null };
    expect(await loadPriceList(admin({ profiles: paid, subscriptions: { data: { plan_version: '2026-11-07' }, error: null } }), 'u')).toBe(PREVIOUS_PRICE_LIST_VERSION);
    expect(await loadPriceList(admin({ profiles: { data: { paid_at: null }, error: null }, subscriptions: { data: null, error: null } }), 'u')).toBe(PRICE_LIST_VERSION);
  });

  it('keeps a team on its list when the amount cannot say which', async () => {
    const before = admin({ profiles: { data: { paid_at: '2026-11-20' }, error: null }, subscriptions: { data: { plan_version: '2026-11-07' }, error: null } });
    const first = admin({ profiles: { data: { paid_at: null }, error: null }, subscriptions: { data: null, error: null } });
    const label = { userId: 'u', plan: 'label', interval: 'monthly' as const, amountKobo: 100_000_00 };
    expect(await priceListPaidOn(before, label)).toBe(PREVIOUS_PRICE_LIST_VERSION);
    // A new team settled by hand at an agreed sum starts on today's list.
    expect(await priceListPaidOn(first, { userId: 'u', plan: 'manager', interval: 'monthly', amountKobo: 14_000_00 })).toBe(PRICE_LIST_VERSION);
    // A renewal at the old price stays on the old list.
    expect(await priceListPaidOn(before, { userId: 'u', plan: 'solo', interval: 'monthly', amountKobo: 5_000_00 })).toBe(PREVIOUS_PRICE_LIST_VERSION);
  });

  it('throws when it cannot read, so nobody is charged a guess', async () => {
    const failed = { data: null, error: { message: 'down' } };
    await expect(loadPriceList(admin({ profiles: failed, subscriptions: { data: null, error: null } }), 'u')).rejects.toThrow();
  });
});
