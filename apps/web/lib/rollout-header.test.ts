import { describe, expect, it } from 'vitest';
import {
  isPhaseListOpen,
  isRolloutDelivered,
  phaseStartsFolded,
  rolloutProgressLabel,
  showNewActivityButton,
} from './rollout-header';

describe('rolloutProgressLabel', () => {
  it('says nothing for an empty rollout', () => {
    expect(rolloutProgressLabel(0, 0)).toBe('');
    expect(rolloutProgressLabel(0, 0, { short: true })).toBe('');
  });

  it('counts in words on a computer and as a fraction on a phone', () => {
    expect(rolloutProgressLabel(12, 40)).toBe('12 of 40 done');
    expect(rolloutProgressLabel(12, 40, { short: true })).toBe('12/40');
  });

  it('says All done when everything is done, on both', () => {
    expect(rolloutProgressLabel(23, 23)).toBe('All done');
    expect(rolloutProgressLabel(23, 23, { short: true })).toBe('All done');
  });

  it('never prints DELIVERED or capitals', () => {
    for (let total = 0; total <= 30; total += 1) {
      for (let done = 0; done <= total; done += 1) {
        const label = rolloutProgressLabel(done, total);
        expect(label).not.toMatch(/DELIVERED/);
        expect(label).toBe(label.length ? label[0] + label.slice(1).toLowerCase() : '');
      }
    }
  });
});

describe('showNewActivityButton', () => {
  it('is the main button only while planning', () => {
    expect(showNewActivityButton({ hasPlan: true, released: false })).toBe(true);
    expect(showNewActivityButton({ hasPlan: true, released: true })).toBe(false);
    expect(showNewActivityButton({ hasPlan: false, released: false })).toBe(false);
    expect(showNewActivityButton({ hasPlan: false, released: true })).toBe(false);
  });
});

describe('folding phases', () => {
  it('folds a finished phase and leaves the others open', () => {
    expect(phaseStartsFolded({ done: 17, total: 17 })).toBe(true);
    expect(phaseStartsFolded({ done: 3, total: 17 })).toBe(false);
    expect(phaseStartsFolded({ done: 0, total: 0 })).toBe(false);
    expect(isRolloutDelivered(0, 0)).toBe(false);
  });

  it('lets a search open everything, then the person, then the rule', () => {
    const finished = { done: 3, total: 3 };
    const open = { done: 1, total: 3 };
    for (const summary of [finished, open]) {
      for (const choice of [true, false, undefined]) {
        expect(isPhaseListOpen({ summary, choice, filtering: true })).toBe(true);
      }
      expect(isPhaseListOpen({ summary, choice: true, filtering: false })).toBe(false);
      expect(isPhaseListOpen({ summary, choice: false, filtering: false })).toBe(true);
    }
    expect(isPhaseListOpen({ summary: finished, choice: undefined, filtering: false })).toBe(false);
    expect(isPhaseListOpen({ summary: open, choice: undefined, filtering: false })).toBe(true);
  });
});
