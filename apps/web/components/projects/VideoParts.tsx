'use client';

// The music video project's own top half (#1389, mock screen 4,
// docs/mocks/projects/mock.html): the shoot day and the money, which are what
// slip, and one place for each cut. Same card look as the rest of the page.

import { useState } from 'react';
import Link from 'next/link';
import { ExternalLink, MapPin } from '@/components/icons';
import { VIDEO_CUTS, budgetSummary, shootDetailLine, shootHeadline } from '@/lib/projects/rows';
import type { ProjectDetails } from '@/lib/projects/details';
import { videoCardState } from '@/lib/projects/song-video';

const card = 'rounded-[14px] border border-stroke-default bg-bg-surface lg:rounded-2xl';

/** Shoot day and place, then call time and director. The whole card edits it. */
export function ShootCard({ details, onEdit }: { details: ProjectDetails; onEdit: () => void }) {
  const headline = shootHeadline(details);
  const detail = shootDetailLine(details);
  return (
    <button
      type="button"
      onClick={onEdit}
      className={`${card} motion-focus block w-full px-3.5 py-3 text-left transition-colors hover:bg-bg-hover lg:px-5 lg:py-4`}
    >
      <span className={`flex items-center gap-2 text-body font-semibold ${headline ? 'text-content-primary' : 'text-content-secondary'}`}>
        <MapPin aria-hidden className="size-4 shrink-0" />
        {headline ?? 'Add the shoot day'}
      </span>
      <span className="mt-0.5 block text-[13px] text-content-secondary">
        {detail ?? (headline ? 'Add the call time and director' : 'Day, place, call time and director')}
      </span>
    </button>
  );
}

/** Budget against what is spent, typed in by the team (nothing is charged). */
export function BudgetCard({ details, onEdit }: { details: ProjectDetails; onEdit: () => void }) {
  const summary = budgetSummary(details);
  return (
    <button
      type="button"
      onClick={onEdit}
      className={`${card} motion-focus block w-full px-3.5 py-3 text-left transition-colors hover:bg-bg-hover lg:px-5 lg:py-4`}
    >
      <span className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="text-content-secondary">Budget</span>
        <span className={`font-semibold tabular-nums ${summary ? (summary.over ? 'text-status-error' : 'text-content-primary') : 'text-content-tertiary'}`}>
          {summary ? summary.line : 'Add'}
        </span>
      </span>
      {summary ? (
        <span
          role="progressbar"
          aria-label="Budget spent"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={summary.percent}
          className="mt-2 block h-1.5 overflow-hidden rounded-full bg-stroke-strong"
        >
          <span className={`block h-full rounded-full ${summary.over ? 'bg-status-error' : 'bg-brand'}`} style={{ width: `${summary.percent}%` }} />
        </span>
      ) : null}
      {summary?.over ? <span className="mt-1.5 block text-small text-status-error">Over budget</span> : null}
    </button>
  );
}

/**
 * Treatment, rough cut, final and the 9:16 cut, one link each. Opening a link
 * leaves for wherever the team keeps the file (Frame.io, Drive and so on).
 */
export function CutTabs({ details, onEdit }: { details: ProjectDetails; onEdit: (key: (typeof VIDEO_CUTS)[number]['key']) => void }) {
  const [picked, setPicked] = useState(0);
  const cut = VIDEO_CUTS[picked];
  const url = typeof details[cut.key] === 'string' ? (details[cut.key] as string) : null;
  return (
    <section aria-label="Cuts" className={`${card} px-3.5 py-3 lg:px-5 lg:py-4`}>
      <div role="tablist" aria-label="Cuts" className="flex gap-1 overflow-x-auto">
        {VIDEO_CUTS.map((entry, index) => {
          const on = index === picked;
          const has = typeof details[entry.key] === 'string';
          return (
            <button
              key={entry.key}
              type="button"
              role="tab"
              id={`cut-tab-${entry.key}`}
              aria-selected={on}
              aria-controls="cut-panel"
              onClick={() => setPicked(index)}
              className={`motion-focus inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] transition-colors sm:min-h-9 ${
                on ? 'bg-bg-active font-semibold text-content-primary' : 'text-content-secondary hover:text-content-primary'
              }`}
            >
              {entry.label}
              {has ? <span aria-label="has a link" className="size-1.5 rounded-full bg-brand" /> : null}
            </button>
          );
        })}
      </div>
      <div id="cut-panel" role="tabpanel" aria-labelledby={`cut-tab-${cut.key}`} className="mt-2 flex items-center justify-between gap-3">
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="motion-focus inline-flex min-h-11 min-w-0 items-center gap-1.5 text-sm font-semibold text-content-primary hover:underline"
          >
            <ExternalLink aria-hidden className="size-4 shrink-0" />
            <span className="truncate">Open the {cut.label === '9:16' ? '9:16 cut' : cut.label.toLowerCase()}</span>
          </a>
        ) : (
          <p className="text-[13px] text-content-secondary">No link for the {cut.label === '9:16' ? '9:16 cut' : cut.label.toLowerCase()} yet</p>
        )}
        <button
          type="button"
          onClick={() => onEdit(cut.key)}
          className="motion-focus inline-flex min-h-10 shrink-0 items-center rounded-full border border-stroke-strong px-3.5 text-[13px] font-semibold text-content-primary transition-colors hover:bg-bg-hover sm:min-h-9"
        >
          {url ? 'Change' : 'Add a link'}
        </button>
      </div>
    </section>
  );
}

/**
 * A song's music video, inside the song's page (#1618, mock
 * docs/mocks/song-first screens 2 to 5). With no video yet it is one quiet Add
 * row; tapping it adds the video straight away, no form. With one, it is one
 * card: where the video is, one line, and one button (set the shoot day, open
 * the shoot, or watch the cut). Money shows only once a budget is typed.
 */
export function SongVideoCard({
  video,
  today,
  href,
  adding,
  onAdd,
}: {
  video: { id: string; details: ProjectDetails } | null;
  today: string;
  /** The video's own page, where its shoot, cuts and budget are edited. */
  href: string | null;
  adding: boolean;
  onAdd: () => void;
}) {
  if (!video) {
    return (
      <button
        type="button"
        onClick={onAdd}
        disabled={adding}
        className="motion-focus flex min-h-11 w-full items-center gap-2 rounded-[14px] border border-dashed border-stroke-control px-4 text-body text-content-secondary transition-colors hover:bg-bg-hover hover:text-content-primary disabled:opacity-50 lg:rounded-2xl"
      >
        <span aria-hidden className="text-section leading-none">+</span>
        {adding ? 'Adding the video' : 'Add a video'}
      </button>
    );
  }
  const state = videoCardState(video.details, today);
  const filled = state.action.kind !== 'details';
  const buttonClass = `motion-focus motion-press mt-4 flex min-h-11 w-full items-center justify-center rounded-full px-5 text-sm font-semibold transition-opacity ${
    filled ? 'bg-brand text-content-inverse hover:opacity-90' : 'border border-stroke-strong text-content-primary hover:bg-bg-hover'
  }`;
  return (
    <section aria-label="Music video" className={`${card} px-3.5 py-4 lg:px-5`}>
      <div className="flex items-center justify-between text-small">
        <span className="font-semibold text-content-primary">Music video</span>
        <span className="text-content-secondary">{state.step}</span>
      </div>
      <p className="mt-3 text-section font-semibold leading-tight text-content-primary">{state.headline}</p>
      <p className="mt-1 text-body text-content-secondary">{state.line}</p>
      {state.money ? (
        <>
          <div className="mt-4 flex items-baseline justify-between text-small">
            <span className="text-content-secondary">Paid</span>
            <span className={`font-semibold tabular-nums ${state.money.over ? 'text-status-error' : 'text-content-primary'}`}>{state.money.line}</span>
          </div>
          <div
            role="progressbar"
            aria-label="Paid so far"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={state.money.percent}
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stroke-strong"
          >
            <div className={`h-full rounded-full ${state.money.over ? 'bg-status-error' : 'bg-brand'}`} style={{ width: `${state.money.percent}%` }} />
          </div>
        </>
      ) : null}
      {state.action.kind === 'watch' ? (
        <a href={state.action.url} target="_blank" rel="noreferrer" className={buttonClass}>
          {state.action.label}
        </a>
      ) : href ? (
        <Link href={href} className={buttonClass}>
          {state.action.label}
        </Link>
      ) : null}
    </section>
  );
}
