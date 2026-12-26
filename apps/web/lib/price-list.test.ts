import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  PREVIOUS_PRICE_LIST_VERSION,
  PRICE_LIST_VERSION,
  PRICING_TIERS,
  PRICING_TIER_ORDER,
  getTierPrice,
  priceListForAmount,
  type PricingTierId,
} from '@urganize/pricing';
import { quotePlanChange } from './plan-change';
import { priceListPaidOn } from './referrals-server';
import { periodAmount } from './self-serve';

// One price list for everyone (#1859). The list before the 2026-12-25 reprice is
// only for reading a period that was already paid for on it.

const SOLD: PricingTierId[] = ['solo', 'solo_plus', 'manager', 'pro'];
const naira = (list?: typeof PRICE_LIST_VERSION | typeof PREVIOUS_PRICE_LIST_VERSION) =>
  SOLD.map((id) => [getTierPrice(id, 'monthly', list)?.amount, getTierPrice(id, 'annual', list)?.amount]);

describe('the two price lists', () => {
  it('sells every team the same prices, yearly at ten months', () => {
    expect(naira()).toEqual([[5_300, 53_000], [12_500, 125_000], [16_100, 161_000], [41_300, 413_000]]);
  });

  it('still knows what the list before it cost', () => {
    expect(naira(PREVIOUS_PRICE_LIST_VERSION)).toEqual([[5_000, 50_000], [12_000, 120_000], [15_000, 150_000], [40_000, 400_000]]);
    expect(periodAmount('solo', 'monthly', 0, 'NGN')).toBe(5_300);
  });

  it('reads the list back from the amount paid, so a payment already made is read right', () => {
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

describe('moving up from a period paid on the old list', () => {
  it('credits what they paid and charges today\'s price for the new plan', () => {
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
    expect(quote).toMatchObject({ kind: 'upgrade', amountMinorUnit: 11_100_00 });
  });
});

describe('priceListPaidOn', () => {
  it('records the list the amount came from, and today\'s when the amount cannot say', () => {
    expect(priceListPaidOn({ plan: 'solo', interval: 'monthly', amountKobo: 5_000_00 })).toBe(PREVIOUS_PRICE_LIST_VERSION);
    expect(priceListPaidOn({ plan: 'solo', interval: 'monthly', amountKobo: 5_300_00 })).toBe(PRICE_LIST_VERSION);
    expect(priceListPaidOn({ plan: 'manager', interval: 'monthly', amountKobo: 14_000_00 })).toBe(PRICE_LIST_VERSION);
    expect(priceListPaidOn({ plan: 'label', interval: 'monthly', amountKobo: 100_000_00 })).toBe(PRICE_LIST_VERSION);
  });
});

describe('nobody is quoted the old list', () => {
  it('no page, route or server file asks for it', () => {
    const files = execSync('git ls-files app components lib', { cwd: join(__dirname, '..'), encoding: 'utf8' })
      .split('\n')
      .filter((file) => /\.tsx?$/.test(file) && !file.includes('.test.'));
    const users = files.filter((file) => readFileSync(join(__dirname, '..', file), 'utf8').includes('PREVIOUS_PRICE_LIST_VERSION'));
    expect(users).toEqual([]);
  });
});
