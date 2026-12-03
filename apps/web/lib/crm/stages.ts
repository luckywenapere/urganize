// The CRM's kinds and stages (#1485). Pure, no IO.
//
// Stages are stored as stable keys; labels are what people read. Each kind has
// its own list, and the closed stages (Lost, Passed) ask for a one-tap reason.

export const CRM_KINDS = ['lead', 'investor', 'partner', 'press'] as const;
export type CrmKind = (typeof CRM_KINDS)[number];

export const CRM_KIND_LABEL: Record<CrmKind, string> = {
  lead: 'Lead',
  investor: 'Investor',
  partner: 'Partner',
  press: 'Press',
};

export const CRM_KIND_PLURAL: Record<CrmKind, string> = {
  lead: 'Leads',
  investor: 'Investors',
  partner: 'Partners',
  press: 'Press',
};

export const CRM_STAGES = [
  'new',
  'talking',
  'demo_booked',
  'trial',
  'paying',
  'lost',
  'due_diligence',
  'committed',
  'passed',
  'working_together',
  'ended',
] as const;
export type CrmStage = (typeof CRM_STAGES)[number];

export const CRM_STAGE_LABEL: Record<CrmStage, string> = {
  new: 'New',
  talking: 'Talking',
  demo_booked: 'Demo booked',
  trial: 'Trial',
  paying: 'Paying',
  lost: 'Lost',
  due_diligence: 'Due diligence',
  committed: 'Committed',
  passed: 'Passed',
  working_together: 'Working together',
  ended: 'Ended',
};

export const STAGES_BY_KIND: Record<CrmKind, readonly CrmStage[]> = {
  lead: ['new', 'talking', 'demo_booked', 'trial', 'paying', 'lost'],
  investor: ['new', 'talking', 'due_diligence', 'committed', 'passed'],
  partner: ['new', 'talking', 'working_together', 'ended'],
  press: ['new', 'talking', 'working_together', 'ended'],
};

/** Stages that ask "why?" in one tap when someone moves a person there. */
export const REASON_STAGES: ReadonlySet<CrmStage> = new Set(['lost', 'passed']);

export const CLOSED_REASONS: Record<'lost' | 'passed', readonly string[]> = {
  lost: ['Too expensive', 'Not the right time', 'Chose something else', 'Stopped replying', 'Stopped paying', 'Other'],
  passed: ['Too early', 'Not their sector', 'Cheque size', 'Stopped replying', 'Other'],
};

/** What a lead is (#1485, approved 3 Dec 2026). Leads only; other kinds keep their role line. */
export const LEAD_TYPES = ['manager', 'label', 'artist', 'distributor', 'other'] as const;
export type LeadType = (typeof LEAD_TYPES)[number];

export const LEAD_TYPE_LABEL: Record<LeadType, string> = {
  manager: 'Manager',
  label: 'Label',
  artist: 'Artist',
  distributor: 'Distributor',
  other: 'Other',
};

export function isLeadType(value: unknown): value is LeadType {
  return typeof value === 'string' && (LEAD_TYPES as readonly string[]).includes(value);
}

export function isCrmKind(value: unknown): value is CrmKind {
  return typeof value === 'string' && (CRM_KINDS as readonly string[]).includes(value);
}

export function isCrmStage(value: unknown): value is CrmStage {
  return typeof value === 'string' && (CRM_STAGES as readonly string[]).includes(value);
}

/** True when the stage belongs to the kind's own list. */
export function stageFitsKind(kind: CrmKind, stage: CrmStage): boolean {
  return STAGES_BY_KIND[kind].includes(stage);
}

/**
 * The stage a person lands on after their kind changes: the same stage when the
 * new kind has it, otherwise New. So a Lead in Talking who turns out to be an
 * investor stays in Talking, and a Lead on Trial becomes a New investor.
 */
export function stageForKindChange(nextKind: CrmKind, stage: CrmStage): CrmStage {
  return stageFitsKind(nextKind, stage) ? stage : 'new';
}

/** Where a stage sits in its kind's list, for "only move forward" checks. -1 when it does not fit. */
export function stageRank(kind: CrmKind, stage: CrmStage): number {
  return STAGES_BY_KIND[kind].indexOf(stage);
}

/** Open means still in play: not Lost, Passed or Ended. */
export function isOpenStage(stage: CrmStage): boolean {
  return stage !== 'lost' && stage !== 'passed' && stage !== 'ended';
}

/** A reason from the one-tap list, or null. Free text goes in the note, not here. */
export function cleanClosedReason(stage: CrmStage, reason: unknown): string | null {
  if (stage !== 'lost' && stage !== 'passed') return null;
  if (typeof reason !== 'string') return null;
  return CLOSED_REASONS[stage].includes(reason) ? reason : null;
}

/**
 * Where a person came from (#1485, approved 3 Dec 2026). The first three are
 * set by the CRM itself; the AI reads the rest from notes, or someone picks one.
 */
export const CRM_SOURCES = ['waitlist', 'feedback_form', 'app_signup', 'introduction', 'event', 'social', 'outreach', 'other'] as const;
export type CrmSource = (typeof CRM_SOURCES)[number];

export const CRM_SOURCE_LABEL: Record<CrmSource, string> = {
  waitlist: 'Waitlist',
  feedback_form: 'Feedback form',
  app_signup: 'App sign-up',
  introduction: 'Introduction',
  event: 'Event',
  social: 'Social media',
  outreach: 'Our outreach',
  other: 'Other',
};

/** The ones a note can set. The first three only the CRM sets. */
export const NOTE_SOURCES: readonly CrmSource[] = ['introduction', 'event', 'social', 'outreach', 'other'];

export function isCrmSource(value: unknown): value is CrmSource {
  return typeof value === 'string' && (CRM_SOURCES as readonly string[]).includes(value);
}
