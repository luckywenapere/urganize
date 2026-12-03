// New project, one question per screen (#1512, Oyin approved
// docs/mocks/onboarding-v2 on 3 Dec 2026). The questions and the answers are
// the ones the one-page form asked (lib/onboarding-flow.ts): where the music
// is, the artist, single, EP or album, a name, and the day. What changes is
// that each gets its own screen, and a Ready to release project with a day
// also gets "Here's what's ahead" before the plan is built.
//
// Pure, so the order and the numbers are tested (lib/onboarding-steps.test.ts).

import { getTemplateStats } from '@/lib/release-templates/loader';
import { isEarlyStage, type MusicForm } from '@/lib/onboarding-flow';

export type ProjectStep = 'stage' | 'artist' | 'kind' | 'name' | 'when' | 'ahead';

const isYmd = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value);

/** The screens this project needs, in order. Answers can change the list. */
export function projectSteps(form: MusicForm): ProjectStep[] {
  const steps: ProjectStep[] = ['stage', 'artist', 'kind', 'name'];
  if (form.stage === 'ready' || form.stage === 'out') steps.push('when');
  if (form.stage === 'ready' && !form.noDate && isYmd(form.date)) steps.push('ahead');
  return steps;
}

export function nextProjectStep(steps: ProjectStep[], current: ProjectStep): ProjectStep | null {
  const index = steps.indexOf(current);
  return index < 0 || index >= steps.length - 1 ? null : steps[index + 1];
}

export function previousProjectStep(steps: ProjectStep[], current: ProjectStep): ProjectStep | null {
  const index = steps.indexOf(current);
  return index <= 0 ? null : steps[index - 1];
}

/** What stops this one screen moving on, or '' when nothing does. */
export function stepBlocker(step: ProjectStep, form: MusicForm, todayYmd: string): string {
  if (step === 'stage') return form.stage ? '' : 'Pick where it is now.';
  if (step === 'artist') return form.artist.trim() ? '' : 'Add the artist.';
  if (step === 'when') {
    if (form.stage === 'out') {
      if (!form.outWhen) return 'Pick when it came out.';
      if (form.outWhen === 'day' && !isYmd(form.outDay)) return 'Pick the day.';
    }
    if (form.stage === 'ready' && !form.noDate) {
      if (!isYmd(form.date)) return 'Pick the day, or choose No date yet.';
      if (form.date < todayYmd) return 'That day has passed.';
    }
  }
  return '';
}

/** Whether this is the screen that saves the project. */
export function isLastProjectStep(steps: ProjectStep[], current: ProjectStep): boolean {
  return steps[steps.length - 1] === current;
}

/** A day moved by whole days, in UTC so a clock change never skips one. */
export function shiftDay(ymd: string, days: number): string {
  if (!isYmd(ymd)) return ymd;
  const date = new Date(`${ymd}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Whole weeks from today to the day, rounded up. 0 for today or a day gone. */
export function weeksUntil(todayYmd: string, dayYmd: string): number {
  if (!isYmd(todayYmd) || !isYmd(dayYmd)) return 0;
  const days = Math.round((Date.parse(`${dayYmd}T00:00:00Z`) - Date.parse(`${todayYmd}T00:00:00Z`)) / 86_400_000);
  return days <= 0 ? 0 : Math.ceil(days / 7);
}

/** "8 weeks away", "1 week away", "This week". */
export function weeksAwayLabel(weeks: number): string {
  if (weeks <= 0) return 'This week';
  return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} away`;
}

export type AheadSummary = {
  /** How many activities the real playbook makes. */
  count: number;
  weeks: number;
  /** "Fri 29 Jan". */
  day: string;
};

/** Built only from their answers and the real playbook, never a made-up number. */
export function aheadSummary(form: MusicForm, todayYmd: string): AheadSummary | null {
  if (form.stage !== 'ready' || form.noDate || !isYmd(form.date)) return null;
  const releaseType = form.kind === 'unsure' ? 'single' : form.kind;
  return {
    count: getTemplateStats(releaseType).activityCount,
    weeks: weeksUntil(todayYmd, form.date),
    day: shortDay(form.date),
  };
}

export function shortDay(ymd: string): string {
  if (!isYmd(ymd)) return '';
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

export function longDay(ymd: string): string {
  if (!isYmd(ymd)) return '';
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** The lines on "Building your plan": what the save is doing for them. */
export function buildingLines(form: MusicForm, todayYmd: string): string[] {
  const title = form.name.trim() || 'it';
  if (!form.stage || isEarlyStage(form.stage)) {
    return [`Adding ${form.artist.trim() || 'the artist'}`, `Saving ${title}`, 'Opening it'];
  }
  const ahead = aheadSummary(form, todayYmd);
  if (ahead) {
    return [
      ahead.weeks > 0
        ? `${ahead.weeks} ${ahead.weeks === 1 ? 'week' : 'weeks'} to ${ahead.day}`
        : `Release week, ${ahead.day}`,
      `${ahead.count} things to do, in order`,
      'Your first steps',
      `Opening ${title}`,
    ];
  }
  if (form.stage === 'out') return ['Your plan for after the release', `Opening ${title}`];
  return [`Saving ${title}`, `Opening ${title}`];
}
