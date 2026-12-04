import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ACCEPT_LIFETIME_MS,
  CONSENT_STORAGE_KEY,
  REJECT_LIFETIME_MS,
  __resetConsentForTests,
  readConsent,
  resolveConsent,
  serializeConsent,
  setConsent,
  whenConsentDecided,
} from './consent';

const NOW = Date.UTC(2026, 11, 4);

describe('resolveConsent', () => {
  it('is undecided with nothing stored', () => {
    expect(resolveConsent(null, NOW)).toBeNull();
  });

  it('reads a fresh accept and a fresh reject', () => {
    expect(resolveConsent(serializeConsent('accepted', NOW), NOW)).toBe('accepted');
    expect(resolveConsent(serializeConsent('rejected', NOW), NOW)).toBe('rejected');
  });

  it('asks again after 12 months for an accept and 6 months for a reject', () => {
    expect(resolveConsent(serializeConsent('accepted', NOW), NOW + ACCEPT_LIFETIME_MS - 1)).toBe('accepted');
    expect(resolveConsent(serializeConsent('accepted', NOW), NOW + ACCEPT_LIFETIME_MS)).toBeNull();
    expect(resolveConsent(serializeConsent('rejected', NOW), NOW + REJECT_LIFETIME_MS - 1)).toBe('rejected');
    expect(resolveConsent(serializeConsent('rejected', NOW), NOW + REJECT_LIFETIME_MS)).toBeNull();
  });

  it('fails closed on anything it cannot trust', () => {
    expect(resolveConsent('not json', NOW)).toBeNull();
    expect(resolveConsent('"accepted"', NOW)).toBeNull();
    expect(resolveConsent(JSON.stringify({ v: 2, choice: 'accepted', at: NOW }), NOW)).toBeNull();
    expect(resolveConsent(JSON.stringify({ v: 1, choice: 'yes', at: NOW }), NOW)).toBeNull();
    expect(resolveConsent(JSON.stringify({ v: 1, choice: 'accepted' }), NOW)).toBeNull();
    // A date in the future would make an accept last forever.
    expect(resolveConsent(JSON.stringify({ v: 1, choice: 'accepted', at: NOW + 1000 }), NOW)).toBeNull();
  });
});

describe('browser state', () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    __resetConsentForTests();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('saves the choice and reads it back', () => {
    expect(readConsent()).toBeNull();
    setConsent('accepted', NOW);
    expect(store.get(CONSENT_STORAGE_KEY)).toBe(serializeConsent('accepted', NOW));
    expect(readConsent(NOW)).toBe('accepted');
  });

  it('waits for a choice, then resolves with it', async () => {
    const pending = whenConsentDecided();
    let settled: boolean | null = null;
    void pending.then((v) => (settled = v));
    await Promise.resolve();
    expect(settled).toBeNull();
    setConsent('accepted', NOW);
    await expect(pending).resolves.toBe(true);
  });

  it('resolves false at once when already rejected', async () => {
    store.set(CONSENT_STORAGE_KEY, serializeConsent('rejected', Date.now()));
    await expect(whenConsentDecided()).resolves.toBe(false);
  });

  it('keeps the choice for the page when storage cannot be written', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceeded');
        },
      },
    });
    setConsent('rejected', NOW);
    expect(readConsent(NOW)).toBe('rejected');
  });
});
