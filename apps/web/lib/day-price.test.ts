import { describe, expect, it } from 'vitest';
import { getTierPriceIn, type BillingInterval, type PricingCurrencyCode, type PricingTierId } from '@urganize/pricing';
import { dayPriceLine } from './day-price';

const line = (tier: PricingTierId, interval: BillingInterval, currency: PricingCurrencyCode = 'NGN') =>
  dayPriceLine({ tier, interval, currency, amount: getTierPriceIn(tier, interval, currency)?.amount });

describe('dayPriceLine', () => {
  it('says what one artist pays a day, next to something that costs more', () => {
    expect(line('solo', 'monthly')).toBe('About ₦175 a day. Less than a bottle of Coke.');
    expect(line('solo', 'annual')).toBe('About ₦145 a day. Less than a bottle of Coke.');
  });

  it('drops the comparison when it might not be true', () => {
    expect(line('solo_plus', 'monthly')).toBe('About ₦410 a day.');
  });

  it('splits a roster plan by artist', () => {
    expect(line('manager', 'monthly')).toBe('About ₦530 a day, ₦175 an artist.');
    expect(line('pro', 'monthly')).toBe('About ₦1,360 a day, ₦270 an artist.');
  });

  it('uses the amount it is given, so an old price stays the old price', () => {
    expect(dayPriceLine({ tier: 'solo', amount: 5_000, interval: 'monthly', currency: 'NGN' })).toContain('₦165 a day');
  });

  it('works in dollars', () => {
    expect(line('solo', 'monthly', 'USD')).toBe('About $0.26 a day. Less than a coffee.');
  });

  it('says nothing without a price', () => {
    expect(dayPriceLine({ tier: 'solo', amount: 0, interval: 'monthly', currency: 'NGN' })).toBeNull();
    expect(dayPriceLine({ tier: 'label', amount: 100_000, interval: 'monthly', currency: 'NGN' })).toBeNull();
  });
});
