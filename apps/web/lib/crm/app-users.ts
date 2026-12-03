// App users in the CRM (#1485, approved 3 Dec 2026). Pure, no IO.
//
// "Bring in app users" adds each team's owner as a lead, at the stage their
// plan says, and new sign-ups are added by themselves after that. These rules
// decide the stage, the type and who is skipped; server.ts does the writes.

import { getTier, isPricingTierId } from '@urganize/pricing';
import type { TeamAccessReason, TeamAccessState } from '@/lib/team-billing';
import type { CrmStage, LeadType } from './stages';

export type AppTeam = {
  workspaceId: string;
  teamName: string | null;
  createdAt: string | null;
  ownerUserId: string;
  ownerName: string | null;
  ownerEmail: string | null;
  /** profiles.role: what they picked at sign-up. */
  ownerRole: string | null;
  /** subscriptions.plan, when they have one. */
  plan: string | null;
  state: TeamAccessState;
  reason: TeamAccessReason;
  /** The short link they came through (go.urganize.app/<slug>), when one was recorded. */
  sourceSlug?: string | null;
};

export type AppUserStage = { stage: CrmStage; closedReason: string | null; group: AppUserGroup };
export type AppUserGroup = 'paying' | 'trial' | 'stopped' | 'never_paid';

/** Paying to Paying, a trial to Trial, stopped paying to Lost, never paid to New. */
export function stageForAppTeam(state: TeamAccessState, reason: TeamAccessReason): AppUserStage {
  if (state === 'paid') return { stage: 'paying', closedReason: null, group: 'paying' };
  // Comped teams use it free because we gave them access: a trial, not paying.
  if (state === 'trial' || state === 'grace' || state === 'comped') return { stage: 'trial', closedReason: null, group: 'trial' };
  if (state === 'read_only' && reason === 'payment_failed') return { stage: 'lost', closedReason: 'Stopped paying', group: 'stopped' };
  return { stage: 'new', closedReason: null, group: 'never_paid' };
}

/** A guess from sign-up: Label plan, then what they said they are. Labels cannot say so at sign-up. */
export function leadTypeFromSignup(role: string | null, plan: string | null): LeadType {
  if (plan === 'label' || plan === 'enterprise') return 'label';
  if (role === 'artist') return 'artist';
  if (role === 'manager' || role === 'artist-manager' || role === 'artist-team') return 'manager';
  return 'other';
}

export const normalizeEmail = (email: string | null | undefined): string | null => {
  const clean = String(email || '').trim().toLowerCase();
  return clean.includes('@') ? clean : null;
};

export type AppUserPlan = {
  add: Array<AppTeam & { email: string; name: string } & AppUserStage & { leadType: LeadType }>;
  /** Already in the CRM by email: linked to their team, not copied. */
  link: Array<{ personId: string; team: AppTeam }>;
  counts: Record<AppUserGroup, number>;
};

/**
 * Who to add and who to link. One owner may run several teams: the newest
 * team wins, so a person is added once. Our own accounts and owners with no
 * email are left out.
 */
export function planAppUsers(
  teams: AppTeam[],
  existing: Array<{ id: string; email: string | null }>,
  internalEmails: { has(email: string): boolean }
): AppUserPlan {
  const byEmail = new Map<string, string>();
  for (const person of existing) {
    const email = normalizeEmail(person.email);
    if (email && !byEmail.has(email)) byEmail.set(email, person.id);
  }
  const newestFirst = [...teams].sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '') || 0);
  const seen = new Set<string>();
  const plan: AppUserPlan = { add: [], link: [], counts: { paying: 0, trial: 0, stopped: 0, never_paid: 0 } };
  for (const team of newestFirst) {
    const email = normalizeEmail(team.ownerEmail);
    if (!email || internalEmails.has(email) || seen.has(email)) continue;
    seen.add(email);
    const personId = byEmail.get(email);
    if (personId) {
      plan.link.push({ personId, team });
      continue;
    }
    const stage = stageForAppTeam(team.state, team.reason);
    const name = (team.ownerName || '').trim() || email.split('@')[0];
    plan.add.push({ ...team, email, name: name.slice(0, 160), ...stage, leadType: leadTypeFromSignup(team.ownerRole, team.plan) });
    plan.counts[stage.group] += 1;
  }
  return plan;
}

/** The note on a person added from the app. */
export function joinedNote(team: AppTeam, formatDay: (iso: string) => string): string {
  const when = team.createdAt ? ` on ${formatDay(team.createdAt)}` : '';
  const as = team.teamName ? ` as team ${team.teamName}` : '';
  const plan =
    team.state === 'paid'
      ? `Paying${isPricingTierId(team.plan) ? `, ${getTier(team.plan).label} plan` : ''}.`
      : team.state === 'comped'
        ? 'Free access given by us.'
        : team.state === 'trial' || team.state === 'grace'
          ? 'On a trial.'
          : team.state === 'read_only' && team.reason === 'payment_failed'
            ? 'Paid before, stopped paying.'
            : 'Never paid.';
  return `Joined the app${when}${as}. ${plan}`;
}
