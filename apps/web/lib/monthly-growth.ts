// Monthly growth for the admin Overview (#1863): how fast the number of people
// on Urganize grows.
//
// Growth = new people in the period / people we already had when it started.
// The headline uses the last 30 days, always a full period, so the first days
// of a month never read as a drop. The list uses Lagos calendar months, and
// the current one is marked "so far".
//
// Deleted accounts leave no row behind, so past months count only the people
// who are still here. A month that started from nobody has no rate (null).

import { presenceDay } from './presence';

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export type GrowthMonth = {
  /** "2026-12", a Lagos month. */
  key: string;
  /** "December 2026". */
  label: string;
  newPeople: number;
  /** People we had by the end of the month (by now, for the current one). */
  total: number;
  /** 0.2 is 20%; null when the month started from nobody. */
  rate: number | null;
  soFar: boolean;
};

export type MonthlyGrowth = {
  last30: { newPeople: number; rate: number | null };
  /** Every month since the first account, newest first. */
  months: GrowthMonth[];
};

function rateOf(newPeople: number, before: number): number | null {
  return before > 0 ? newPeople / before : null;
}

function previousMonth(key: string): string {
  const [year, month] = key.split('-').map(Number);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`;
}

/** `joined`: one entry per person, when their account was made. */
export function buildMonthlyGrowth(joined: Array<string | null>, now: Date): MonthlyGrowth {
  const since30 = now.getTime() - 30 * DAY_MS;
  const perMonth = new Map<string, number>();
  let new30 = 0;
  for (const value of joined) {
    const ms = value ? Date.parse(value) : NaN;
    if (!Number.isFinite(ms)) continue;
    if (ms >= since30) new30 += 1;
    const key = presenceDay(new Date(ms)).slice(0, 7);
    perMonth.set(key, (perMonth.get(key) ?? 0) + 1);
  }

  const months: GrowthMonth[] = [];
  const first = [...perMonth.keys()].sort()[0];
  const current = presenceDay(now).slice(0, 7);
  // Backwards from today's total, so the newest row always equals People.
  let total = joined.length;
  for (let key = current; first && key >= first; key = previousMonth(key)) {
    const newPeople = perMonth.get(key) ?? 0;
    const before = total - newPeople;
    months.push({
      key,
      label: `${MONTH_NAMES[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`,
      newPeople,
      total,
      // Accounts with no date sit under the first month, so it never has a rate.
      rate: key === first ? null : rateOf(newPeople, before),
      soFar: key === current,
    });
    total = before;
  }

  return { last30: { newPeople: new30, rate: rateOf(new30, joined.length - new30) }, months };
}

const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });

/** 0.234 -> "+23%", 0.042 -> "+4.2%", null -> a dash. */
export function growthLabel(rate: number | null): string {
  if (rate === null) return '—';
  const percent = rate * 100;
  const text = (percent < 10 ? oneDecimal : whole).format(percent);
  return percent > 0 ? `+${text}%` : `${text}%`;
}
