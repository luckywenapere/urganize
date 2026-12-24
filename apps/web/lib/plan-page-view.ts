export type PlanPageGate = 'loading' | 'sign_in' | 'open';

/**
 * What the plan page (/locked) shows before anything about plans. The plan is
 * only fetched for a signed-in user, so `isPlanLoading` never ends for a
 * visitor who is signed out: check for the user first (#1770).
 */
export function planPageGate(input: {
  isAuthLoading: boolean;
  userId: string | null;
  isPlanLoading: boolean;
}): PlanPageGate {
  if (input.isAuthLoading) return 'loading';
  if (!input.userId) return 'sign_in';
  return input.isPlanLoading ? 'loading' : 'open';
}
