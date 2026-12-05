import { describe, expect, it } from 'vitest';
import {
  ACCEPT_CREATIVE_TERMS,
  CREATIVE_TERMS,
  CREATIVE_TERMS_VERSION,
  isPayoutTermsVersion,
} from './creative-terms';
import { CREATIVE_DELIVERY_GRACE_DAYS, CREATIVE_PLATFORM_FEE_BPS } from './creative-portal';
import { CURATOR_TERMS_VERSION } from './pitch-payments';
import { CURATOR_TERMS } from './pitch-payment-terms';

describe('the Creative Terms (#1560)', () => {
  it('have their own version, separate from the Curator Terms', () => {
    expect(CREATIVE_TERMS.version).toBe(CREATIVE_TERMS_VERSION);
    expect(CREATIVE_TERMS_VERSION).not.toBe(CURATOR_TERMS_VERSION);
    expect(CREATIVE_TERMS.title).toBe('Creative Terms');
    expect(ACCEPT_CREATIVE_TERMS).toContain(CREATIVE_TERMS.title);
  });

  it('fit the column the version is stored in (1 to 60 characters)', () => {
    expect(CREATIVE_TERMS_VERSION.length).toBeGreaterThan(0);
    expect(CREATIVE_TERMS_VERSION.length).toBeLessThanOrEqual(60);
  });

  it('state the fee and the grace days the code actually uses', () => {
    const text = CREATIVE_TERMS.clauses.map((clause) => clause.body).join(' ');
    expect(text).toContain(`${CREATIVE_PLATFORM_FEE_BPS / 100}%`);
    expect(text).toContain(`${CREATIVE_DELIVERY_GRACE_DAYS} days of the due date`);
  });

  it('never talk about pitches or playlists', () => {
    const text = CREATIVE_TERMS.clauses.map((clause) => `${clause.title} ${clause.body}`).join(' ');
    expect(text).not.toMatch(/pitch|playlist|curator/i);
  });

  it('follow the house copy rules: no em dashes, no "workspace"', () => {
    for (const clause of CREATIVE_TERMS.clauses) {
      expect(`${clause.title} ${clause.body}`).not.toMatch(/—|workspace/i);
    }
  });
});

describe('the bank form accepts either set of terms', () => {
  it('takes the curator and the creative versions', () => {
    expect(isPayoutTermsVersion(CURATOR_TERMS.version)).toBe(true);
    expect(isPayoutTermsVersion(CREATIVE_TERMS.version)).toBe(true);
  });

  it('refuses anything else, so a stale form has to read the terms again', () => {
    expect(isPayoutTermsVersion('2026-01-01-draft')).toBe(false);
    expect(isPayoutTermsVersion('')).toBe(false);
    expect(isPayoutTermsVersion(undefined)).toBe(false);
    expect(isPayoutTermsVersion(42)).toBe(false);
  });
});
