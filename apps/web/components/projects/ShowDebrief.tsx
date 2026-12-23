'use client';

import { useState } from 'react';
import {
  DEBRIEF_MOOD_LABELS,
  DEBRIEF_MOODS,
  DEBRIEF_TEXT_MAX,
  debriefSummary,
  isDebriefMood,
  lessonLead,
  type DebriefMood,
  type ShowLesson,
} from '@/lib/shows/debrief';
import type { ProjectDetails } from '@/lib/projects/details';

const card = 'rounded-[14px] border border-stroke-default bg-bg-surface lg:rounded-2xl';
const field =
  'motion-focus h-11 w-full rounded-[10px] border border-stroke-control bg-bg-base px-3 text-sm text-content-primary focus:border-stroke-strong focus:outline-none';

type Save = (details: Record<string, string | number | null>) => Promise<boolean>;

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/**
 * The morning after (#1678, mock screen 8): three questions, only the first
 * needed, one Done. Once answered it shrinks to one line with Edit.
 */
export function ShowDebrief({ details, venue, busy, onSave }: { details: ProjectDetails; venue: string | null; busy: boolean; onSave: Save }) {
  const answered = isDebriefMood(details.debrief_mood);
  const [editing, setEditing] = useState(!answered);
  const [mood, setMood] = useState<DebriefMood | null>(answered ? (details.debrief_mood as DebriefMood) : null);
  const [worked, setWorked] = useState(text(details.debrief_worked));
  const [change, setChange] = useState(text(details.debrief_change));
  const summary = debriefSummary(details);

  if (!editing && summary) {
    return (
      <section className={`${card} flex items-center justify-between gap-3 px-3.5 py-3 lg:px-5 lg:py-4`} aria-label="How the show went">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-content-secondary">How it went</p>
          <p className="mt-0.5 truncate text-[15px] text-content-primary">{summary}</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="motion-focus motion-press inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-sm font-medium text-content-primary hover:bg-bg-hover"
        >
          Edit
        </button>
      </section>
    );
  }

  return (
    <section className={`${card} px-3.5 py-3 lg:px-5 lg:py-4`} aria-label="How the show went">
      <p className="text-[13px] font-medium text-content-secondary">After the show</p>
      <h2 className="mt-0.5 text-[20px] font-semibold text-content-primary">{venue ? `How did ${venue} go?` : 'How did the show go?'}</h2>
      <form
        className="mt-3 space-y-3"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!mood) return;
          const saved = await onSave({
            debrief_mood: mood,
            debrief_worked: worked.trim() ? worked.trim() : null,
            debrief_change: change.trim() ? change.trim() : null,
          });
          if (saved) setEditing(false);
        }}
      >
        <div role="group" aria-label="How the crowd took it" className="grid grid-cols-3 gap-2">
          {DEBRIEF_MOODS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={mood === value}
              disabled={busy}
              onClick={() => setMood(value)}
              className={`motion-focus motion-press min-h-11 rounded-full border text-sm font-semibold text-content-primary disabled:opacity-50 ${
                mood === value ? 'border-content-primary bg-bg-hover' : 'border-stroke-control hover:border-content-secondary'
              }`}
            >
              {DEBRIEF_MOOD_LABELS[value]}
            </button>
          ))}
        </div>
        <label className="block">
          <span className="mb-1 block text-[15px] font-medium text-content-primary">What worked best?</span>
          <input
            type="text"
            value={worked}
            maxLength={DEBRIEF_TEXT_MAX}
            placeholder="Optional"
            onChange={(e) => setWorked(e.target.value)}
            className={field}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[15px] font-medium text-content-primary">What would you change next time?</span>
          <input
            type="text"
            value={change}
            maxLength={DEBRIEF_TEXT_MAX}
            placeholder="Optional"
            onChange={(e) => setChange(e.target.value)}
            className={field}
          />
          <span className="mt-1 block text-[13px] text-content-secondary">Chappi shows you this before your next show.</span>
        </label>
        <button
          type="submit"
          disabled={busy || !mood}
          className="motion-focus motion-press inline-flex min-h-11 w-full items-center justify-center rounded-full bg-content-primary px-5 text-sm font-medium text-content-inverse disabled:opacity-50"
        >
          Done
        </button>
      </form>
    </section>
  );
}

/** Last show's lesson, on the next show's page (#1678). */
export function ShowLessonCard({ lesson }: { lesson: ShowLesson }) {
  return (
    <section className={`${card} px-3.5 py-3 lg:px-5 lg:py-4`} aria-label="From your last show">
      <p className="text-[13px] font-medium text-content-secondary">{lessonLead(lesson)}</p>
      <p className="mt-1 text-[15px] text-content-primary">{lesson.change}</p>
    </section>
  );
}
