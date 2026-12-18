'use client';

// The six questions before the account (#1516, docs/mocks/onboarding-v4,
// approved 4 Dec 2026). The whole career, not one release: who they are, their
// artists, what's going on, what's hardest (answered back in one line), what's
// next for each artist, and their roster in one place. Choices are labels
// only. Rules and copy are pure in lib/career-onboarding.ts.

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  Building2,
  CalendarDays,
  Check,
  Disc3,
  FileText,
  ListChecks,
  Megaphone,
  Mic,
  Plus,
  User,
  Users,
  X,
  type LucideIcon,
} from '@/components/icons';
import {
  CAREER_GOING_OPTIONS,
  CAREER_HOOK,
  CAREER_TOTAL_PAGES,
  CAREER_WHO_OPTIONS,
  NEXT_OPTIONS,
  addCareerArtist,
  artistsHeading,
  careerPageNumber,
  careerProgress,
  careerStepBlocker,
  goingHeading,
  hardestOptions,
  hardestReply,
  nextCareerStep,
  nextHeading,
  previousCareerStep,
  removeCareerArtist,
  rosterPreview,
  rosterSummary,
  setCareerArtistNext,
  toggleCareerGoing,
  type CareerDraft,
  type CareerGoing,
  type CareerHardest,
  type CareerStep,
  type CareerWho,
} from '@/lib/career-onboarding';
import { initialsOf, inputClass, primaryButtonClass, surfaceClass, textLinkClass } from './OnboardingFrame';
import { PickCard, SHELL_CLASS, StepHeading, StepTop } from './ProjectSteps';

const WHO_ICONS: Record<CareerWho, LucideIcon> = { artist: Mic, manager: Users, label: Building2 };
const GOING_ICONS: Record<CareerGoing, LucideIcon> = { new_music: Mic, music_out: Disc3, getting_heard: Megaphone, team: Users };
const HARDEST_ICONS: Record<CareerHardest, LucideIcon> = {
  no_structure: ListChecks,
  doing_everything: User,
  money: CalendarDays,
  metadata: FileText,
};

/** Eight weeks out: where the single playbook starts, so the whole plan fits. */
function eightWeeksOut(today: string): string {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 56);
  return date.toISOString().slice(0, 10);
}

function Initials({ name, small = false }: { name: string; small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-brand/15 font-semibold text-brand ${small ? 'h-7 w-7 text-[11px]' : 'h-8 w-8 text-[11px]'}`}
    >
      {initialsOf(name)}
    </span>
  );
}

/** A tick-box card for "pick everything that's true". */
function CheckCard({ Icon, label, checked, onToggle }: { Icon: LucideIcon; label: string; checked: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className={`motion-press flex min-h-[56px] w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors duration-fast ${
        checked ? 'border-brand bg-brand/10' : 'border-stroke-control bg-bg-surface app-glass hover:bg-bg-hover'
      }`}
    >
      <span aria-hidden="true" className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${checked ? 'bg-brand text-content-inverse' : 'bg-bg-hover text-content-primary'}`}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="flex-1 text-[15.5px] font-semibold text-content-primary">{label}</span>
      <span
        aria-hidden="true"
        className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border-[1.5px] ${checked ? 'border-brand bg-brand text-content-inverse' : 'border-content-tertiary'}`}
      >
        {checked ? <Check className="h-3 w-3" /> : null}
      </span>
    </button>
  );
}

export function CareerQuestions({
  draft,
  onChange,
  today,
  onDone,
  loginHref = '/login',
}: {
  draft: CareerDraft;
  onChange: (next: CareerDraft) => void;
  today: string;
  /** All six answered: open the account screen to save them. */
  onDone: (draft: CareerDraft) => void;
  loginHref?: string;
}) {
  const step = draft.step;
  const [typed, setTyped] = useState('');
  // Opens on the first artist with something coming, not one with nothing planned.
  const [rosterTab, setRosterTab] = useState<number | null>(null);
  const blocker = careerStepBlocker(step, draft, today);
  const headingId = `career-step-${step}`;
  // The answer back appears under the choices; on a short window the question
  // scrolls inside the card, so bring the answer into view when it changes.
  const replyRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (step === 'hardest' && draft.hardest) replyRef.current?.scrollIntoView({ block: 'nearest' });
  }, [step, draft.hardest]);

  const go = (next: CareerDraft, to: CareerStep | null) => {
    if (to) onChange({ ...next, step: to });
    else onDone({ ...next, done: true });
  };

  const advance = (next: CareerDraft = draft) => {
    if (careerStepBlocker(step, next, today)) {
      onChange(next);
      return;
    }
    go(next, nextCareerStep(step));
  };

  const back = () => {
    const previous = previousCareerStep(step);
    if (previous) onChange({ ...draft, step: previous });
  };

  const addTyped = () => {
    if (!typed.trim()) return;
    onChange(addCareerArtist(draft, typed));
    setTyped('');
  };

  const onArtistKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (draft.who === 'artist') {
      advance();
      return;
    }
    if (typed.trim()) addTyped();
    else if (draft.artists.length) advance();
  };

  const top = (
    <StepTop
      pct={careerProgress(step)}
      count={`${careerPageNumber(step)}/${CAREER_TOTAL_PAGES}`}
      onBack={previousCareerStep(step) ? back : undefined}
    />
  );

  const continueButton = (label = 'Continue') => (
    <div className="mt-6">
      <button
        type="button"
        onClick={() => {
          if (step === 'artists' && typed.trim()) {
            const next = addCareerArtist(draft, typed);
            setTyped('');
            advance(next);
            return;
          }
          advance();
        }}
        disabled={Boolean(blocker) && !(step === 'artists' && typed.trim())}
        aria-describedby={`${headingId}-blocker`}
        className={primaryButtonClass}
      >
        {label}
      </button>
      <p id={`${headingId}-blocker`} className="mt-2 min-h-5 text-center text-[13px] text-content-secondary">
        {step === 'artists' && typed.trim() ? '' : blocker}
      </p>
    </div>
  );

  let body: React.ReactNode = null;
  let bottom: React.ReactNode = null;

  if (step === 'who') {
    body = (
      <>
        <StepHeading id={headingId} title={CAREER_HOOK} line="Who are you in music?" />
        <div role="radiogroup" aria-labelledby={headingId} className="mt-6 grid gap-2.5">
          {CAREER_WHO_OPTIONS.map((option) => (
            <PickCard
              key={option.value}
              Icon={WHO_ICONS[option.value]}
              label={option.label}
              selected={draft.who === option.value}
              onPick={() => {
                // An artist has one artist: their own name. Switching drops a roster made for someone else.
                const keep = option.value === 'artist' ? draft.artists.slice(0, 1) : draft.artists;
                advance({ ...draft, who: option.value, artists: keep });
              }}
            />
          ))}
        </div>
      </>
    );
    bottom = (
      <p className="mt-6 text-center text-sm text-content-secondary">
        Already have an account?{' '}
        <a href={loginHref} className={textLinkClass}>
          Log in
        </a>
      </p>
    );
  }

  if (step === 'artists') {
    const heading = artistsHeading(draft.who);
    const solo = draft.who === 'artist';
    body = (
      <>
        <StepHeading id={headingId} title={heading.title} line={heading.sub} />
        {!solo && draft.artists.length ? (
          <ul className="mt-6 flex flex-wrap gap-2" aria-label="Artists added">
            {draft.artists.map((artist, index) => (
              <li key={artist.name} className={`${surfaceClass} inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-2 text-[14px] font-semibold`}>
                <Initials name={artist.name} small />
                {artist.name}
                <button
                  type="button"
                  onClick={() => onChange(removeCareerArtist(draft, index))}
                  aria-label={`Remove ${artist.name}`}
                  className="grid h-7 w-7 place-items-center rounded-full text-content-secondary hover:bg-bg-hover"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-4 flex items-center gap-2">
          <input
            type="text"
            aria-labelledby={headingId}
            value={solo ? draft.artists[0]?.name ?? '' : typed}
            onChange={(event) => {
              const value = event.target.value;
              if (!solo) {
                setTyped(value);
                return;
              }
              // Kept as typed (spaces and all) until it is saved; trimmed there.
              const current = draft.artists[0];
              onChange({ ...draft, artists: value ? [{ name: value.slice(0, 120), next: current?.next ?? 'none', date: current?.date ?? '' }] : [] });
            }}
            onKeyDown={onArtistKey}
            placeholder={solo ? 'Artist name' : 'Artist name, then Add'}
            autoComplete="off"
            autoCapitalize="words"
            maxLength={120}
            className={`${inputClass} h-14 text-[17px] font-semibold`}
          />
          {!solo ? (
            <button
              type="button"
              onClick={addTyped}
              disabled={!typed.trim()}
              className="motion-press inline-flex h-14 shrink-0 items-center gap-1.5 rounded-xl bg-brand px-4 text-[14px] font-semibold text-content-inverse disabled:opacity-40"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </button>
          ) : null}
        </div>
      </>
    );
    bottom = continueButton();
  }

  if (step === 'going') {
    body = (
      <>
        <StepHeading id={headingId} title={goingHeading(draft.who)} line="Pick everything that’s true." />
        <div role="group" aria-labelledby={headingId} className="mt-6 grid gap-2">
          {CAREER_GOING_OPTIONS.map((option) => (
            <CheckCard
              key={option.value}
              Icon={GOING_ICONS[option.value]}
              label={option.label}
              checked={draft.going.includes(option.value)}
              onToggle={() => onChange(toggleCareerGoing(draft, option.value))}
            />
          ))}
        </div>
      </>
    );
    bottom = continueButton();
  }

  if (step === 'hardest') {
    body = (
      <>
        <StepHeading id={headingId} title="What’s the hardest part right now?" />
        <div role="radiogroup" aria-labelledby={headingId} className="mt-6 grid gap-2">
          {hardestOptions(draft.who).map((option) => (
            <PickCard
              key={option.value}
              Icon={HARDEST_ICONS[option.value]}
              label={option.label}
              selected={draft.hardest === option.value}
              advances={false}
              onPick={() => onChange({ ...draft, hardest: option.value })}
            />
          ))}
        </div>
        {draft.hardest ? (
          <p ref={replyRef} aria-live="polite" className="mt-4 text-[15px] leading-relaxed text-content-primary">
            {hardestReply(draft.hardest, draft.who)}
          </p>
        ) : null}
      </>
    );
    bottom = continueButton();
  }

  if (step === 'next') {
    const heading = nextHeading(draft.who);
    body = (
      <>
        <StepHeading id={headingId} title={heading.title} line={heading.sub} />
        <ul className="mt-6 grid gap-2.5">
          {draft.artists.map((artist, index) => (
            <li key={artist.name} className={`${surfaceClass} rounded-xl p-3`}>
              <div className="flex items-center gap-3">
                <Initials name={artist.name} />
                <span className="flex-1 text-[15px] font-semibold text-content-primary">{artist.name}</span>
              </div>
              <div role="radiogroup" aria-label={`What’s next for ${artist.name}`} className="mt-2.5 flex flex-wrap gap-1.5">
                {NEXT_OPTIONS.map((option) => {
                  const on = artist.next === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() =>
                        onChange(
                          setCareerArtistNext(
                            draft,
                            index,
                            option.value,
                            option.value === 'music_out' ? artist.date || eightWeeksOut(today) : ''
                          )
                        )
                      }
                      className={`motion-press min-h-9 rounded-full px-3.5 text-[13.5px] font-semibold ${
                        on ? 'bg-brand text-content-inverse' : 'border border-stroke-control bg-bg-surface text-content-primary hover:bg-bg-hover'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              {artist.next === 'music_out' ? (
                <label className="mt-2.5 flex items-center gap-2 text-[13.5px] text-content-secondary">
                  Out on
                  <input
                    type="date"
                    value={artist.date}
                    min={today}
                    onChange={(event) => onChange(setCareerArtistNext(draft, index, 'music_out', event.target.value))}
                    className="h-10 rounded-lg border border-stroke-control bg-bg-surface px-2.5 text-[15px] text-content-primary"
                  />
                  <button
                    type="button"
                    onClick={() => onChange(setCareerArtistNext(draft, index, 'music_out', ''))}
                    className={`${textLinkClass} text-[13px]`}
                  >
                    No day yet
                  </button>
                </label>
              ) : null}
            </li>
          ))}
        </ul>
      </>
    );
    bottom = continueButton();
  }

  if (step === 'roster') {
    const entries = rosterPreview(draft, today);
    const firstComing = Math.max(0, draft.artists.findIndex((artist) => artist.next !== 'none'));
    const tab = Math.min(rosterTab ?? firstComing, Math.max(0, entries.length - 1));
    const entry = entries[tab];
    body = (
      <>
        <StepHeading
          id={headingId}
          title={draft.who === 'artist' ? 'Here’s your music, in one place.' : 'Here’s your roster, in one place.'}
          line={rosterSummary(draft)}
        />
        <div className={`${surfaceClass} mt-6 rounded-xl p-3.5`}>
          {entries.length > 1 ? (
            <div role="tablist" aria-label="Artists" className="flex gap-1 overflow-x-auto rounded-full bg-bg-hover p-1">
              {entries.map((item, index) => (
                <button
                  key={item.name}
                  type="button"
                  role="tab"
                  aria-selected={index === tab}
                  onClick={() => setRosterTab(index)}
                  className={`min-h-9 flex-1 shrink-0 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold ${
                    index === tab ? 'bg-bg-surface text-content-primary shadow-sm' : 'text-content-secondary'
                  }`}
                >
                  {item.name.split(/\s+/)[0]}
                </button>
              ))}
            </div>
          ) : null}
          {entry ? (
            <div className={entries.length > 1 ? 'mt-3' : ''}>
              <div className="text-[12px] font-semibold uppercase tracking-wider text-content-secondary">{entry.heading}</div>
              <ul className="mt-2 grid gap-1.5">
                {entry.steps.map((item) => (
                  <li key={item.title} className="flex items-center gap-2.5 rounded-lg bg-bg-hover px-2.5 py-2 text-[14px] text-content-primary">
                    <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border-[1.5px] border-content-tertiary" />
                    <span className="flex-1">{item.title}</span>
                    <span className="text-[12px] tabular-nums text-content-secondary">{item.when}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
        <p className="mt-3 text-[14px] text-content-secondary">
          {draft.who === 'artist'
            ? 'It keeps going after this: the next record, the next drop.'
            : 'Each artist keeps going after this: the next record, the next drop, the next pitch.'}
        </p>
      </>
    );
    bottom = continueButton('Save it');
  }

  // Continue is always on screen (#1551): on a phone the card is the page and
  // the button sits at its bottom; on a computer the card never grows past the
  // window, the question scrolls inside it and the button stays pinned below.
  return (
    <section aria-labelledby={headingId} className={`${SHELL_CLASS} min-h-[calc(100dvh-7.5rem)] md:max-h-[calc(100dvh-9.5rem)] md:min-h-0`}>
      {top}
      <div className="-mx-1 flex min-h-0 flex-1 flex-col px-1 md:overflow-y-auto">
        {body}
        <div className="flex-1" />
      </div>
      {bottom}
    </section>
  );
}

/** The first question, drawn before the page is ready (the onboarding loading.tsx). */
export function CareerQuestionsSkeleton() {
  return (
    <div className={`${SHELL_CLASS} min-h-[calc(100dvh-7.5rem)] md:min-h-0`} aria-busy="true">
      <StepTop pct={careerProgress('who')} count={`1/${CAREER_TOTAL_PAGES}`} />
      <StepHeading id="career-step-skeleton" title={CAREER_HOOK} line="Who are you in music?" />
      <div className="mt-6 grid gap-2.5">
        {CAREER_WHO_OPTIONS.map((option) => (
          <div key={option.value} className="h-[60px] rounded-xl border border-stroke-control bg-bg-surface app-glass" />
        ))}
      </div>
      <div className="flex-1" />
    </div>
  );
}
