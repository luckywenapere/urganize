import { describe, expect, it } from 'vitest';
import { planPageGate } from './plan-page-view';

describe('what the plan page shows before the plans (#1770)', () => {
  it('waits while the session is still being read', () => {
    expect(planPageGate({ isAuthLoading: true, userId: null, isPlanLoading: true })).toBe('loading');
    expect(planPageGate({ isAuthLoading: true, userId: 'u1', isPlanLoading: false })).toBe('loading');
  });

  it('asks a signed-out visitor to sign in, though no plan will ever load for them', () => {
    expect(planPageGate({ isAuthLoading: false, userId: null, isPlanLoading: true })).toBe('sign_in');
  });

  it('waits for the plan of someone signed in, then opens', () => {
    expect(planPageGate({ isAuthLoading: false, userId: 'u1', isPlanLoading: true })).toBe('loading');
    expect(planPageGate({ isAuthLoading: false, userId: 'u1', isPlanLoading: false })).toBe('open');
  });
});
