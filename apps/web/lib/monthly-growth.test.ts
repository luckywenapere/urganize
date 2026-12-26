import { describe, expect, it } from 'vitest';
import { buildMonthlyGrowth, growthLabel } from './monthly-growth';

// 13:00 in Lagos on 10 December 2026.
const NOW = new Date('2026-12-10T12:00:00.000Z');
const at = (iso: string, count = 1) => Array.from({ length: count }, () => iso);

describe('buildMonthlyGrowth', () => {
  const growth = buildMonthlyGrowth(
    [
      ...at('2026-09-05T10:00:00.000Z', 10),
      // Nobody in October.
      ...at('2026-11-05T10:00:00.000Z', 5),
      // 00:30 on 1 December in Lagos, still 30 November in UTC.
      ...at('2026-11-30T23:30:00.000Z', 3),
    ],
    NOW
  );

  it('lists every month since the first account, newest first, by Lagos months', () => {
    expect(growth.months.map((m) => [m.label, m.newPeople, m.total, m.rate, m.soFar])).toEqual([
      ['December 2026', 3, 18, 3 / 15, true],
      ['November 2026', 5, 15, 5 / 10, false],
      ['October 2026', 0, 10, 0, false],
      ['September 2026', 10, 10, null, false],
    ]);
  });

  it('measures the headline over a full 30 days, never a part month', () => {
    // 10 Nov 12:00 UTC onwards: only the 3 December people are new.
    expect(growth.last30).toEqual({ newPeople: 3, rate: 3 / 15 });
  });

  it('keeps accounts with no date in the total without inventing a month for them', () => {
    const undated = buildMonthlyGrowth([null, 'not a date', ...at('2026-12-02T10:00:00.000Z', 1)], NOW);
    expect(undated.months).toEqual([
      { key: '2026-12', label: 'December 2026', newPeople: 1, total: 3, rate: null, soFar: true },
    ]);
  });

  it('crosses a year end', () => {
    const months = buildMonthlyGrowth(at('2026-12-02T10:00:00.000Z', 2), new Date('2027-01-05T12:00:00.000Z')).months;
    expect(months.map((m) => m.key)).toEqual(['2027-01', '2026-12']);
  });

  it('has no rate and no months with nobody', () => {
    expect(buildMonthlyGrowth([], NOW)).toEqual({ last30: { newPeople: 0, rate: null }, months: [] });
  });
});

describe('growthLabel', () => {
  it('reads as a signed percentage, or a dash with nothing to grow from', () => {
    expect(growthLabel(0.234)).toBe('+23%');
    expect(growthLabel(0.042)).toBe('+4.2%');
    expect(growthLabel(12.5)).toBe('+1,250%');
    expect(growthLabel(0)).toBe('0%');
    expect(growthLabel(null)).toBe('—');
  });
});
