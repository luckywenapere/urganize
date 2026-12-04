// What a project's row says on the artist page's Projects list (#1389). Each
// type leads with the one thing that matters for it (mock screen 1,
// docs/mocks/projects/mock.html). Pure, so the words are tested.

import type { ProjectDetails } from './details';
import type { ProjectType } from './types';

const TYPE_LABEL: Record<ProjectType, string> = {
  idea: 'Idea',
  song: 'Song',
  video: 'Music video',
  deal: 'Brand deal',
};

export function projectTypeLabel(type: ProjectType): string {
  return TYPE_LABEL[type];
}

const STAGE_LABEL: Record<string, string> = {
  idea: 'Idea',
  writing: 'Writing',
  recording: 'Recording',
  mixing: 'Mixing',
  mastered: 'Mastered',
  treatment: 'Treatment',
  prep: 'Prep',
  shoot: 'Shoot',
  edit: 'Edit',
  final: 'Final',
  talks: 'Talks',
  signed: 'Signed',
  approval: 'Approval',
  live: 'Live',
  paid: 'Paid',
};

export function projectStageLabel(stage: string | null): string | null {
  return stage ? (STAGE_LABEL[stage] ?? null) : null;
}

/** "₦3.5M", "₦150k", "₦500": how people say an amount out loud. */
export function formatNaira(kobo: number): string {
  const naira = kobo / 100;
  const short = (value: number, unit: string) => `₦${Number(value.toFixed(1)).toString()}${unit}`;
  if (naira >= 1_000_000) return short(naira / 1_000_000, 'M');
  if (naira >= 1_000) return short(naira / 1_000, 'k');
  return `₦${Math.round(naira)}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "14 Dec" from "2026-12-14". */
function shortDate(value: string): string {
  const [, m, d] = value.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

const num = (details: ProjectDetails, key: string): number | null =>
  typeof details[key] === 'number' ? (details[key] as number) : null;
const str = (details: ProjectDetails, key: string): string | null =>
  typeof details[key] === 'string' ? (details[key] as string) : null;

export type ProjectRowInput = {
  type: ProjectType;
  stage: string | null;
  details: ProjectDetails;
  songCount: number;
  doneCount: number;
  /** Already worded, for example "Fri" or "next week". */
  nextSession: string | null;
};

export function projectRowLine(p: ProjectRowInput): string {
  const stage = projectStageLabel(p.stage);
  switch (p.type) {
    case 'idea':
      return 'Just an idea';
    case 'song': {
      const signed = num(p.details, 'split_signed');
      const total = num(p.details, 'split_total');
      return [
        stage,
        p.songCount ? `${p.doneCount} of ${p.songCount === 1 ? '1 song' : `${p.songCount} songs`} done` : 'Add the first song',
        p.nextSession ? `next ${p.nextSession}` : null,
        signed !== null && total ? `splits ${signed} of ${total} signed` : null,
      ]
        .filter(Boolean)
        .join(' · ');
    }
    case 'video': {
      const shoot = str(p.details, 'shoot_date');
      const budget = num(p.details, 'budget_kobo');
      const spent = num(p.details, 'spent_kobo');
      const parts = [
        shoot ? `Shoot ${shortDate(shoot)}` : null,
        budget !== null ? `${formatNaira(spent ?? 0)} of ${formatNaira(budget)} spent` : null,
      ].filter(Boolean);
      return parts.length ? parts.join(' · ') : (stage ?? 'Music video');
    }
    case 'deal': {
      const due = str(p.details, 'next_due_label');
      if (due) return due;
      const fee = num(p.details, 'fee_kobo');
      if (fee !== null) {
        return [stage, `${formatNaira(num(p.details, 'paid_kobo') ?? 0)} of ${formatNaira(fee)} paid`].filter(Boolean).join(' · ');
      }
      return stage ?? 'Brand deal';
    }
  }
}
