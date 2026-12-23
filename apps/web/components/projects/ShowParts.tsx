'use client';

import { useState } from 'react';
import { tipForWeek } from '@/lib/shows/playbook';
import { factsFromDetails } from '@/lib/shows/plan';
import {
  answerLabel,
  countdownLabel,
  nextShowQuestion,
  prepWeekIndex,
  setLengthLine,
  showDayLabel,
  type ShowQuestion,
} from '@/lib/shows/questions';
import { lagosToday } from '@/lib/next-records';
import type { ProjectDetails } from '@/lib/projects/details';
import { needsDebrief, showHasPassed, type ShowLesson } from '@/lib/shows/debrief';
import { ShowDebrief, ShowLessonCard } from './ShowDebrief';

const card = 'rounded-[14px] border border-stroke-default bg-bg-surface lg:rounded-2xl';
const field =
  'motion-focus h-11 w-full rounded-[10px] border border-stroke-control bg-bg-base px-3 text-sm text-content-primary focus:border-stroke-strong focus:outline-none';

type Save = (details: Record<string, string | number | null>) => Promise<boolean>;

/**
 * The top of a show's page (#1623, mock screens 5 and 7): the day and the
 * venue, then one question at a time, then this week's tip from the playbook.
 * The prep plan itself is the tasks card below it.
 */
export function ShowTop({
  details,
  busy,
  onSave,
  lesson = null,
}: {
  details: ProjectDetails;
  busy: boolean;
  onSave: Save;
  lesson?: ShowLesson | null;
}) {
  const today = lagosToday();
  const day = typeof details.show_date === 'string' ? details.show_date : null;
  // After the show (#1678): the debrief takes the place of the questions and
  // the tip, which are about getting ready.
  const passed = showHasPassed(details, today);
  const question = passed ? null : nextShowQuestion(details);
  const tip = day && !passed ? tipForWeek(factsFromDetails(details), prepWeekIndex(day, today)) : null;
  const venue = typeof details.venue === 'string' && details.venue.trim() ? details.venue.trim() : null;
  const facts = (['crowd', 'room', 'setup'] as const)
    .map((key) => answerLabel(key, details[key]))
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="space-y-3 lg:space-y-4">
      {passed && needsDebrief(details, today) ? <ShowDebrief details={details} venue={venue} busy={busy} onSave={onSave} /> : null}
      {day ? <ShowFacts details={details} day={day} today={today} facts={facts} /> : <ShowDayForm busy={busy} onSave={onSave} />}
      {passed && !needsDebrief(details, today) ? <ShowDebrief details={details} venue={venue} busy={busy} onSave={onSave} /> : null}
      {!passed && lesson ? <ShowLessonCard lesson={lesson} /> : null}
      {day && question ? <ShowQuestionCard key={question.key} question={question} busy={busy} onSave={onSave} /> : null}
      {tip ? (
        <section className={`${card} px-3.5 py-3 lg:px-5 lg:py-4`} aria-label="This week from Chappi">
          <p className="text-[13px] font-medium text-content-secondary">This week from Chappi</p>
          <p className="mt-1 text-[15px] text-content-primary">{tip.text}</p>
        </section>
      ) : null}
    </div>
  );
}

function ShowFacts({ details, day, today, facts }: { details: ProjectDetails; day: string; today: string; facts: string }) {
  const venue = typeof details.venue === 'string' ? details.venue : null;
  const countdown = countdownLabel(day, today);
  const length = setLengthLine(details.set_minutes);
  return (
    <section className={`${card} px-3.5 py-3 lg:px-5 lg:py-4`} aria-label="The show">
      <p className="text-[13px] font-medium text-content-secondary">
        {showDayLabel(day)}
        {countdown ? ` · ${countdown}` : ''}
      </p>
      <p className="mt-0.5 text-[20px] font-semibold text-content-primary">{venue ?? 'Venue not set'}</p>
      {length || facts ? <p className="mt-1 text-[13px] text-content-secondary">{[length, facts].filter(Boolean).join(' · ')}</p> : null}
    </section>
  );
}

function ShowDayForm({ busy, onSave }: { busy: boolean; onSave: Save }) {
  const [day, setDay] = useState('');
  const [venue, setVenue] = useState('');
  return (
    <section className={`${card} px-3.5 py-3 lg:px-5 lg:py-4`} aria-label="When is the show">
      <h2 className="text-[15px] font-semibold text-content-primary">When is the show?</h2>
      <p className="mt-0.5 text-[13px] text-content-secondary">Chappi plans your prep back from the day.</p>
      <form
        className="mt-3 space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!day) return;
          void onSave({ show_date: day, ...(venue.trim() ? { venue: venue.trim() } : {}) });
        }}
      >
        <label className="block">
          <span className="mb-1 block text-[13px] text-content-secondary">Day of the show</span>
          <input type="date" required value={day} min={lagosToday()} onChange={(e) => setDay(e.target.value)} className={field} />
        </label>
        <label className="block">
          <span className="mb-1 block text-[13px] text-content-secondary">Venue (optional)</span>
          <input type="text" value={venue} maxLength={120} onChange={(e) => setVenue(e.target.value)} className={field} />
        </label>
        <button
          type="submit"
          disabled={busy || !day}
          className="motion-focus motion-press inline-flex min-h-11 items-center rounded-full bg-content-primary px-5 text-sm font-medium text-content-inverse disabled:opacity-50"
        >
          Plan my prep
        </button>
      </form>
    </section>
  );
}

function ShowQuestionCard({ question, busy, onSave }: { question: ShowQuestion; busy: boolean; onSave: Save }) {
  return (
    <section className={`${card} px-3.5 py-3 lg:px-5 lg:py-4`} aria-label="A question from Chappi">
      <p className="text-[13px] font-medium text-content-secondary">So Chappi can tailor your prep</p>
      <h2 className="mt-0.5 text-[15px] font-semibold text-content-primary">{question.question}</h2>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {question.options.map((option) => (
          <button
            key={option.value}
            type="button"
            disabled={busy}
            onClick={() => void onSave({ [question.key]: option.value })}
            className="motion-focus motion-press inline-flex min-h-11 items-center rounded-full border border-stroke-control px-4 text-sm text-content-primary hover:border-content-secondary disabled:opacity-50"
          >
            {option.label}
          </button>
        ))}
      </div>
    </section>
  );
}

/** The show top's loading shape: the facts card and the tip card. */
export function ShowTopSkeleton() {
  return (
    <div className="space-y-3 lg:space-y-4" aria-hidden>
      <div className={`${card} space-y-2 px-3.5 py-3 lg:px-5 lg:py-4`}>
        <div className="h-3.5 w-28 rounded bg-bg-hover" />
        <div className="h-5 w-40 rounded bg-bg-hover" />
        <div className="h-3.5 w-52 rounded bg-bg-hover" />
      </div>
      <div className={`${card} space-y-2 px-3.5 py-3 lg:px-5 lg:py-4`}>
        <div className="h-3.5 w-32 rounded bg-bg-hover" />
        <div className="h-4 w-full rounded bg-bg-hover" />
      </div>
    </div>
  );
}
