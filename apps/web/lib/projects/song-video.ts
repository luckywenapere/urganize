// Songs first (#1618, mock docs/mocks/song-first): a music video lives inside
// its song. These two pure functions decide what the song's video card says
// and the one line a song row shows on the artist page. No React, no I/O.

import type { ProjectDetails } from '@/lib/projects/details';
import { budgetSummary, formatShortDate, projectStageLabel } from '@/lib/projects/rows';

const str = (details: ProjectDetails, key: string): string | null =>
  typeof details[key] === 'string' && (details[key] as string).trim() ? (details[key] as string).trim() : null;

/** Whole days from today to a YYYY-MM-DD day (negative once it has passed). */
export function daysUntil(today: string, day: string): number {
  const a = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  const b = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

export type VideoCardAction =
  | { kind: 'set_shoot'; label: 'Set shoot day' }
  | { kind: 'details'; label: 'Shoot details' | 'Open the video' }
  | { kind: 'watch'; label: 'Watch'; url: string };

export type VideoCardState = {
  /** Where the video is, small on the right of the card. */
  step: string;
  /** The one big line. */
  headline: string;
  /** One plain sentence under it. */
  line: string;
  /** The card's single button. */
  action: VideoCardAction;
  /** Money paid of the budget, only once a budget is typed. */
  money: { line: string; percent: number; over: boolean } | null;
};

/**
 * What a song's video card says, picked in this order: a final cut to watch,
 * a rough cut to watch, the shoot coming up, the shoot done and waiting for a
 * cut, and finally no shoot day yet, which is where most teams start.
 */
export function videoCardState(details: ProjectDetails, today: string): VideoCardState {
  const money = budgetSummary(details);
  const final = str(details, 'final_url');
  if (final) {
    return { step: projectStageLabel('final') ?? 'Final', headline: 'The final cut is ready', line: 'Watch it once more before it goes out.', action: { kind: 'watch', label: 'Watch', url: final }, money };
  }
  const rough = str(details, 'rough_cut_url');
  if (rough) {
    const director = str(details, 'director');
    return {
      step: projectStageLabel('edit') ?? 'Edit',
      headline: 'A rough cut is ready',
      line: `${director ? `From ${director}. ` : ''}Watch it and send your notes.`,
      action: { kind: 'watch', label: 'Watch', url: rough },
      money,
    };
  }
  const shoot = str(details, 'shoot_date');
  if (shoot) {
    const days = daysUntil(today, shoot);
    const place = str(details, 'shoot_place');
    const director = str(details, 'director');
    const where = `${formatShortDate(shoot)}${place ? ` in ${place}` : ''}.`;
    if (days >= 0) {
      return {
        step: projectStageLabel('shoot') ?? 'Shoot',
        headline: days === 0 ? 'Shoot is today' : days === 1 ? 'Shoot is tomorrow' : `Shoot in ${days} days`,
        line: `${where}${director ? ` ${director} is directing.` : ''}`,
        action: { kind: 'details', label: 'Shoot details' },
        money,
      };
    }
    return {
      step: projectStageLabel('edit') ?? 'Edit',
      headline: 'Waiting for the first cut',
      line: `Shot on ${where.slice(0, -1)}. Add the link when the edit comes in.`,
      action: { kind: 'details', label: 'Open the video' },
      money,
    };
  }
  return {
    step: 'Planning',
    headline: 'No shoot day yet',
    line: 'Add it when you know. You can plan the rest first.',
    action: { kind: 'set_shoot', label: 'Set shoot day' },
    money,
  };
}

/**
 * The one line under a song on the artist page: the most urgent thing only.
 * Something to watch first, then the video shoot coming up, then the song's
 * own stage. `urgent` marks a line that needs the person now.
 */
export function songRowLine(
  song: { stage: string | null; type: 'song' | 'idea' },
  video: { details: ProjectDetails } | null,
  today: string
): { text: string; urgent: boolean } {
  if (video) {
    if (str(video.details, 'final_url')) return { text: 'Final cut ready', urgent: true };
    if (str(video.details, 'rough_cut_url')) return { text: 'Rough cut ready', urgent: true };
    const shoot = str(video.details, 'shoot_date');
    if (shoot) {
      const days = daysUntil(today, shoot);
      if (days === 0) return { text: 'Video shoot today', urgent: true };
      if (days > 0 && days <= 7) return { text: days === 1 ? 'Video shoot tomorrow' : `Video shoot in ${days} days`, urgent: false };
    }
  }
  if (song.type === 'idea') return { text: 'Idea', urgent: false };
  return { text: projectStageLabel(song.stage) ?? 'Writing', urgent: false };
}
