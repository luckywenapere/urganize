'use client';

// New project, one question per screen (#1512, Oyin approved
// docs/mocks/onboarding-v2 on 3 Dec 2026). The same questions and answers as
// the one-page form it replaces: where the music is, the artist, single, EP or
// album, a name, then the day (Ready to release) or when it came out (Already
// out). A tap on a single-choice card moves on, so there is no Next button on
// those screens. Ready to release with a day also gets "Here's what's ahead",
// built only from their answers and the real playbook, and every project gets
// "Building your plan" while the save runs.
//
// Why: of the 16 real accounts made 3 to 26 Nov, 2 have a plan and none picked
// a release day (#1412). The order and the numbers are pure in
// lib/onboarding-steps.ts.

import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Disc3,
  ListMusic,
  Mic,
  Music,
  NotebookPen,
  Radio,
  Rocket,
  SlidersHorizontal,
  type LucideIcon,
} from '@/components/icons';
import {
  MUSIC_KIND_LABELS,
  MUSIC_OUT_WHEN_OPTIONS,
  MUSIC_STAGES,
  isEarlyStage,
  kindsForStage,
  type MusicForm,
  type MusicKind,
  type MusicStage,
} from '@/lib/onboarding-flow';
import {
  aheadSummary,
  buildingLines,
  isLastProjectStep,
  longDay,
  nextProjectStep,
  previousProjectStep,
  projectSteps,
  shiftDay,
  stepBlocker,
  weeksAwayLabel,
  weeksUntil,
  type ProjectStep,
} from '@/lib/onboarding-steps';
import { chipClass, inputClass, labelClass, primaryButtonClass, surfaceClass, textLinkClass } from './OnboardingFrame';

const STAGE_ICONS: Record<MusicStage, LucideIcon> = {
  idea: NotebookPen,
  recording: Mic,
  mixing: SlidersHorizontal,
  ready: Rocket,
  out: Radio,
};

const KIND_ICONS: Record<MusicKind, LucideIcon> = { single: Music, ep: Disc3, album: ListMusic, unsure: CircleHelp };
const KIND_LINES: Record<MusicKind, string> = {
  single: 'One song',
  ep: 'A few songs',
  album: 'A full body of work',
  unsure: 'Pick it later',
};

/** One column, centred; a 60% glass card around it from a tablet up. */
export const SHELL_CLASS =
  'mx-auto flex w-full max-w-[520px] animate-fade-in flex-col md:rounded-2xl md:border md:border-stroke-control md:bg-bg-surface app-glass-from-md md:p-8';

export type StepsSubmit =
  | { kind: 'idle' }
  | { kind: 'busy'; label: string }
  | { kind: 'offline' }
  | { kind: 'error'; message: string };

export function StepTop({ pct, count, onBack }: { pct: number; count: string; onBack?: () => void }) {
  return (
    <div className="flex items-center gap-3 pb-6">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="motion-press grid h-11 w-11 shrink-0 place-items-center rounded-full border border-stroke-control bg-bg-surface app-glass text-content-primary hover:bg-bg-hover"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : (
        <span className="h-11 w-0" aria-hidden="true" />
      )}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        aria-label="How far through"
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-brand/15"
      >
        <div className="h-full rounded-full bg-brand transition-[width] duration-slow ease-standard" style={{ width: `${pct}%` }} />
      </div>
      <span className="shrink-0 text-[13px] font-medium tabular-nums text-content-secondary">{count}</span>
    </div>
  );
}

export function StepHeading({ id, title, line }: { id: string; title: string; line?: ReactNode }) {
  return (
    <>
      <h1 id={id} className="text-balance font-display text-[30px] font-bold leading-[1.1] tracking-[-0.02em] text-content-primary md:text-[34px]">
        {title}
      </h1>
      {line ? <p className="mt-2 text-pretty text-[15px] text-content-secondary">{line}</p> : null}
    </>
  );
}

/**
 * A choice card: the whole card is the button. Tapping it moves on, so it
 * carries a chevron; a choice that waits for Continue (`advances={false}`)
 * carries a round radio instead, because a chevron means "go" (#1551).
 */
export function PickCard({
  Icon,
  label,
  line,
  selected,
  advances = true,
  onPick,
}: {
  Icon: LucideIcon;
  label: string;
  /** Optional: choices are labels only since 4 Dec 2026. */
  line?: string;
  selected: boolean;
  advances?: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onPick}
      className={`motion-press flex min-h-[60px] w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors duration-fast ${
        selected
          ? 'border-brand bg-brand/10 shadow-[inset_0_0_0_0.5px_rgb(var(--color-brand))]'
          : 'border-stroke-control bg-bg-surface app-glass hover:bg-bg-hover'
      }`}
    >
      <span
        aria-hidden="true"
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${selected ? 'bg-brand text-content-inverse' : 'bg-bg-hover text-content-primary'}`}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-semibold text-content-primary">{label}</span>
        {line ? <span className="block text-[13px] text-content-secondary">{line}</span> : null}
      </span>
      {!advances ? (
        <span
          aria-hidden="true"
          className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-[1.5px] ${selected ? 'border-brand' : 'border-content-tertiary'}`}
        >
          {selected ? <span className="h-2.5 w-2.5 rounded-full bg-brand" /> : null}
        </span>
      ) : selected ? (
        <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
      ) : (
        <ChevronRight className="h-4 w-4 shrink-0 text-content-tertiary" aria-hidden="true" />
      )}
    </button>
  );
}

export function ProjectSteps({
  form,
  onChange,
  today,
  myName,
  artistSuggestions,
  teamLine,
  firstScreenExtras,
  footer,
  submit,
  onSubmit,
  onExit,
}: {
  form: MusicForm;
  onChange: (next: MusicForm) => void;
  today: string;
  /** Their own name, for "It's me" on the artist screen. */
  myName: string;
  artistSuggestions: string[];
  /** The line under the first question: which team it goes into, or ask to be invited. */
  teamLine: ReactNode;
  /** Under the first question's cards: bring in released music, invite, skip. */
  firstScreenExtras?: ReactNode;
  /** The account row, at the bottom of every screen. */
  footer?: ReactNode;
  submit: StepsSubmit;
  onSubmit: (form: MusicForm) => void;
  /** Back from the first screen, when there is somewhere to go back to. */
  onExit?: () => void;
}) {
  const [step, setStep] = useState<ProjectStep>('stage');
  const steps = projectSteps(form);
  // An answer can take a screen away (No date yet removes What's ahead).
  const current: ProjectStep = steps.includes(step) ? step : steps[steps.length - 1];
  const index = steps.indexOf(current);
  const blocker = stepBlocker(current, form, today);
  const busy = submit.kind === 'busy';
  const last = isLastProjectStep(steps, current);
  const headingId = `project-step-${current}`;

  const set = (patch: Partial<MusicForm>) => onChange({ ...form, ...patch });

  const goTo = (next: ProjectStep | null) => {
    if (next) setStep(next);
  };

  /** Move on from this screen, or save on the last one. `nextForm` is the form with this screen's answer in it. */
  const advance = (nextForm: MusicForm = form) => {
    if (busy) return;
    const nextSteps = projectSteps(nextForm);
    if (stepBlocker(current, nextForm, today)) return;
    if (isLastProjectStep(nextSteps, current)) {
      onSubmit(nextForm);
      return;
    }
    goTo(nextProjectStep(nextSteps, current));
  };

  const back = () => {
    const previous = previousProjectStep(steps, current);
    if (previous) setStep(previous);
    else onExit?.();
  };

  if (busy) return <BuildingScreen lines={buildingLines(form, today)} footer={footer} />;

  const primaryLabel = !last
    ? 'Continue'
    : form.stage && isEarlyStage(form.stage)
      ? 'Add it'
      : 'Build my plan';

  const errorLine =
    submit.kind === 'offline'
      ? 'No connection. Your answers are saved. Tap the button to try again.'
      : submit.kind === 'error'
        ? submit.message
        : '';

  const primary = (
    <button type="submit" disabled={Boolean(blocker)} aria-describedby="project-step-hint" className={primaryButtonClass}>
      {submit.kind === 'offline' || submit.kind === 'error' ? 'Try again' : primaryLabel}
      {last ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
    </button>
  );

  let body: ReactNode = null;
  let actions: ReactNode = null;
  let title = '';
  let line: ReactNode = null;

  if (current === 'stage') {
    title = 'Where is your music now?';
    line = teamLine;
    body = (
      <div role="radiogroup" aria-labelledby={headingId} className="mt-6 grid gap-2.5">
        {MUSIC_STAGES.map((item) => (
          <PickCard
            key={item.value}
            Icon={STAGE_ICONS[item.value]}
            label={item.label}
            line={item.line}
            selected={form.stage === item.value}
            onPick={() => {
              const next: MusicForm = {
                ...form,
                stage: item.value,
                kind: !isEarlyStage(item.value) && form.kind === 'unsure' ? 'single' : form.kind,
              };
              onChange(next);
              advance(next);
            }}
          />
        ))}
      </div>
    );
    actions = firstScreenExtras ?? null;
  } else if (current === 'artist') {
    title = 'Whose music is it?';
    line = 'The artist name, as fans know it.';
    const chips = [myName.trim(), ...artistSuggestions].filter(
      (name, position, all) => name && all.indexOf(name) === position && name.toLowerCase() !== form.artist.trim().toLowerCase()
    );
    body = (
      <>
        <label className="mt-6 block">
          <span className={labelClass}>Artist</span>
          <input
            type="text"
            value={form.artist}
            onChange={(event) => set({ artist: event.target.value.slice(0, 120) })}
            placeholder="Artist name"
            autoComplete="off"
            autoFocus
            className={`${inputClass} h-14 text-[18px] font-semibold`}
          />
        </label>
        {chips.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.slice(0, 6).map((name) => (
              <button key={name} type="button" onClick={() => set({ artist: name })} className={chipClass(false)}>
                {name === myName.trim() ? `It’s me (${name})` : name}
              </button>
            ))}
          </div>
        ) : null}
      </>
    );
    actions = primary;
  } else if (current === 'kind') {
    title = 'Single, EP or album?';
    body = (
      <div role="radiogroup" aria-labelledby={headingId} className="mt-6 grid gap-2.5">
        {kindsForStage(form.stage).map((kind) => (
          <PickCard
            key={kind}
            Icon={KIND_ICONS[kind]}
            label={MUSIC_KIND_LABELS[kind]}
            line={KIND_LINES[kind]}
            selected={form.kind === kind}
            onPick={() => {
              const next = { ...form, kind };
              onChange(next);
              advance(next);
            }}
          />
        ))}
      </div>
    );
  } else if (current === 'name') {
    title = 'What is it called?';
    line = 'A working title is fine.';
    body = (
      <label className="mt-6 block">
        <span className="sr-only">Name</span>
        <input
          type="text"
          value={form.name}
          onChange={(event) => set({ name: event.target.value.slice(0, 140) })}
          placeholder="Untitled"
          autoComplete="off"
          autoFocus
          className={`${inputClass} h-14 text-[18px] font-semibold`}
        />
      </label>
    );
    actions = (
      <>
        {primary}
        {form.name.trim() ? null : (
          <p className="mt-3 text-center text-sm">
            <button type="button" onClick={() => advance({ ...form, name: '' })} className={`${textLinkClass} text-content-secondary`}>
              No name yet
            </button>
          </p>
        )}
      </>
    );
  } else if (current === 'when' && form.stage === 'ready') {
    title = 'When does it come out?';
    line = 'A rough day is fine. You can move it later.';
    const weeks = weeksUntil(today, form.date);
    const earlier = shiftDay(form.date, -7);
    body = (
      <>
        <div className={`${surfaceClass} mt-6 p-5 text-center`}>
          <span className="block text-[12px] font-semibold uppercase tracking-[0.12em] text-content-secondary">Release day</span>
          <span className="mt-1 block font-display text-[26px] font-bold tracking-[-0.02em] text-content-primary">
            {form.noDate || !form.date ? 'No date yet' : longDay(form.date)}
          </span>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              disabled={form.noDate || !form.date || earlier < today}
              onClick={() => set({ noDate: false, date: earlier })}
              className={`${chipClass(false)} whitespace-nowrap disabled:opacity-40`}
            >
              Week back
            </button>
            <label className={`${chipClass(false)} relative cursor-pointer whitespace-nowrap`}>
              Pick a day
              <input
                type="date"
                aria-label="Release day"
                min={today}
                value={form.date}
                onChange={(event) => set({ noDate: false, date: event.target.value })}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
            <button
              type="button"
              disabled={!form.date}
              onClick={() => set({ noDate: false, date: shiftDay(form.date, 7) })}
              className={`${chipClass(false)} whitespace-nowrap disabled:opacity-40`}
            >
              Week on
            </button>
          </div>
        </div>
        {!form.noDate && form.date && form.date >= today ? (
          <p className="mt-4 text-center text-[15px] font-semibold text-brand">{weeksAwayLabel(weeks)}</p>
        ) : null}
      </>
    );
    actions = (
      <>
        {primary}
        <p className="mt-3 text-center text-sm">
          <button type="button" onClick={() => advance({ ...form, noDate: true })} className={`${textLinkClass} text-content-secondary`}>
            No date yet
          </button>
        </p>
      </>
    );
  } else if (current === 'when') {
    title = 'When did it come out?';
    body = (
      <>
        <div role="radiogroup" aria-labelledby={headingId} className="mt-6 flex flex-wrap gap-2">
          {MUSIC_OUT_WHEN_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={form.outWhen === option.value}
              onClick={() => set({ outWhen: option.value })}
              className={chipClass(form.outWhen === option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        {form.outWhen === 'day' ? (
          <input
            type="date"
            aria-label="Day it came out"
            max={today}
            value={form.outDay}
            onChange={(event) => set({ outDay: event.target.value })}
            className={`${inputClass} mt-3 animate-fade-in`}
          />
        ) : null}
      </>
    );
    actions = primary;
  } else if (current === 'ahead') {
    const ahead = aheadSummary(form, today);
    const title_ = form.name.trim() || 'your release';
    title = `Here’s what’s ahead for ${title_}.`;
    const segments = Math.min(Math.max(ahead?.weeks ?? 1, 1), 26);
    body = ahead ? (
      <>
        <div className={`${surfaceClass} mt-6 p-5`}>
          <span className="block font-mono text-[48px] leading-none text-content-primary">{ahead.count}</span>
          <span className="mt-2 block text-[14px] text-content-secondary">things to get done before {ahead.day}</span>
          <div className="mt-4 flex gap-1" aria-hidden="true">
            {Array.from({ length: segments }, (_, position) => (
              <span key={position} className={`h-8 flex-1 rounded-md ${position === 0 ? 'bg-brand' : 'bg-content-primary/10'}`} />
            ))}
          </div>
          <div className="mt-2 flex justify-between font-mono text-[11px] text-content-secondary" aria-hidden="true">
            <span>this week</span>
            <span>release week</span>
          </div>
        </div>
        <p className="mt-4 text-[14.5px] leading-relaxed text-content-secondary">
          Chappi lays them out week by week, so you always know the next one. You and your team tick them off as you go.
        </p>
      </>
    ) : null;
    actions = primary;
  }

  return (
    <div className={SHELL_CLASS}>
      <form
        className="flex min-h-[calc(100dvh-9rem)] flex-col md:min-h-0"
        onSubmit={(event) => {
          event.preventDefault();
          advance();
        }}
      >
        <StepTop
          pct={((index + 1) / steps.length) * 100}
          count={`${index + 1}/${steps.length}`}
          onBack={index > 0 || onExit ? back : undefined}
        />
        <div key={current} className="animate-fade-in">
          <StepHeading id={headingId} title={title} line={line} />
          {body}
        </div>
        <div className="min-h-8 flex-1" />
        <div className="pb-[env(safe-area-inset-bottom,0px)]">
          {actions}
          <p id="project-step-hint" aria-live="polite" className="mt-2 min-h-5 text-center text-[13px] text-content-secondary">
            {errorLine ? <span role="alert" className="text-status-error">{errorLine}</span> : current === 'stage' || current === 'kind' ? '' : blocker}
          </p>
          {footer}
        </div>
      </form>
    </div>
  );
}

export function BuildingScreen({ lines, footer, title = 'Building your plan' }: { lines: string[]; footer?: ReactNode; title?: string }) {
  // The save runs once; each line ticks over on its own so the wait reads as
  // work done for them. The last line stays open until the page moves on.
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (done >= lines.length - 1) return;
    const timer = window.setTimeout(() => setDone((count) => count + 1), 900);
    return () => window.clearTimeout(timer);
  }, [done, lines.length]);
  return (
    <div className={SHELL_CLASS} aria-busy="true">
      <div className="flex min-h-[calc(100dvh-9rem)] flex-col justify-center md:min-h-0">
        <div className={`${surfaceClass} p-6 md:border-0 md:bg-transparent md:p-0`}>
          <h1 className="font-display text-[24px] font-bold tracking-[-0.02em] text-content-primary">{title}</h1>
          <ul className="mt-5 grid gap-4" aria-live="polite">
            {lines.map((text, position) => {
              const state = position < done ? 'done' : position === done ? 'running' : 'waiting';
              return (
                <li key={text} className={`flex items-center gap-3 text-[15px] ${state === 'waiting' ? 'text-content-secondary' : 'text-content-primary'}`}>
                  {state === 'done' ? (
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-content-inverse">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  ) : state === 'running' ? (
                    <span aria-hidden="true" className="h-6 w-6 shrink-0 animate-spin rounded-full border-2 border-brand/25 border-t-brand motion-reduce:animate-none" />
                  ) : (
                    <span aria-hidden="true" className="h-6 w-6 shrink-0 rounded-full border-2 border-stroke-control" />
                  )}
                  <span>{text}</span>
                  <span className="sr-only">{state === 'done' ? ', done' : state === 'running' ? ', in progress' : ''}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      {footer}
    </div>
  );
}

/**
 * The first screen while the page finds out who just signed in: the same top,
 * heading, line and five cards as "Where is your music now?". When the first
 * screen changes, change this with it.
 */
export function ProjectStepsSkeleton({ label, line, footer }: { label: string; line: ReactNode; footer?: ReactNode }) {
  return (
    <div className={SHELL_CLASS} aria-busy="true">
      <span className="sr-only">{label}</span>
      <div className="flex min-h-[calc(100dvh-9rem)] flex-col md:min-h-0">
        <StepTop pct={20} count="1/4" />
        <StepHeading id="project-step-loading" title="Where is your music now?" line={line} />
        <div className="mt-6 grid gap-2.5" aria-hidden="true">
          {MUSIC_STAGES.map((item) => (
            <div key={item.value} className="flex min-h-[60px] items-center gap-3 rounded-xl border border-stroke-control bg-bg-surface app-glass px-4 py-3">
              <span className="h-9 w-9 shrink-0 animate-pulse rounded-lg bg-bg-hover" />
              <span className="min-w-0 flex-1">
                <span className="block h-3.5 w-32 animate-pulse rounded-full bg-bg-hover" />
                <span className="mt-2 block h-2.5 w-44 animate-pulse rounded-full bg-bg-hover" />
              </span>
            </div>
          ))}
        </div>
        <div className="min-h-8 flex-1" />
        {footer}
      </div>
    </div>
  );
}

