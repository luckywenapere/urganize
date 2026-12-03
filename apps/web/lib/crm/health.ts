// How a paying team is doing (#1485, mock crm-founder-view screens 5 and 8). Pure, no IO.
//
// Approved rules: Healthy = someone active in the last 7 days. Quiet = 8 to 20
// days. At risk = 21 days or more, a failed payment, or renewing within 7
// days while quiet.

const DAY_MS = 24 * 60 * 60 * 1000;

export type HealthLevel = 'healthy' | 'quiet' | 'at_risk';

export type TeamHealthInput = {
  lastActiveAt: string | null;
  renewsAt: string | null;
  /** The team's access state from the app (paid, grace, read_only...). */
  state: string | null;
};

export type TeamHealth = { level: HealthLevel; why: string | null; quietDays: number | null; renewsInDays: number | null };

export const HEALTH_LABEL: Record<HealthLevel, string> = { healthy: 'Healthy', quiet: 'Quiet', at_risk: 'At risk' };

export function teamHealth(input: TeamHealthInput, now: Date): TeamHealth {
  const quietDays = input.lastActiveAt ? Math.max(0, Math.floor((now.getTime() - Date.parse(input.lastActiveAt)) / DAY_MS)) : null;
  const renewsInDays = input.renewsAt ? Math.ceil((Date.parse(input.renewsAt) - now.getTime()) / DAY_MS) : null;
  const base = { quietDays, renewsInDays };
  if (input.state === 'grace' || input.state === 'read_only') return { level: 'at_risk', why: 'A payment failed', ...base };
  if (quietDays === null) return { level: 'at_risk', why: 'Nobody has opened it', ...base };
  if (quietDays >= 21) return { level: 'at_risk', why: `Quiet for ${quietDays} days`, ...base };
  if (quietDays > 7 && renewsInDays !== null && renewsInDays >= 0 && renewsInDays <= 7) {
    return { level: 'at_risk', why: `Renews in ${renewsInDays} ${renewsInDays === 1 ? 'day' : 'days'}, quiet for ${quietDays}`, ...base };
  }
  if (quietDays > 7) return { level: 'quiet', why: null, ...base };
  return { level: 'healthy', why: null, ...base };
}

const ORDER: Record<HealthLevel, number> = { at_risk: 0, quiet: 1, healthy: 2 };

/** Most at risk first, then the longest quiet. */
export function byRisk<T extends { health: TeamHealth }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => ORDER[a.health.level] - ORDER[b.health.level] || (b.health.quietDays ?? 9999) - (a.health.quietDays ?? 9999));
}
