'use client';

// The song project's own top half (#1389, mock screens 3 and 7,
// docs/mocks/projects/mock.html): where the song is, the two facts a producer
// asks first, and Get feedback as a button. Same card look as the rest of the
// project page.

import { Loader2, Share2 } from '@/components/icons';
import { STAGES_BY_TYPE, stageIndex } from '@/lib/projects/types';
import { projectStageLabel } from '@/lib/projects/rows';

const card = 'rounded-[14px] border border-stroke-default bg-bg-surface lg:rounded-2xl';

/**
 * A project's steps as one track (a song's, a show's or a video's). Each step is a
 * button: tapping one moves the project there, so a team can catch up or step
 * back in one tap.
 */
export function StageTrack({
  stage,
  disabled,
  onPick,
  className = '',
  type = 'song',
}: {
  stage: string | null;
  disabled: boolean;
  onPick: (stage: string) => void;
  className?: string;
  /** A show and a video use the same track with their own steps (#1623, #1389). */
  type?: 'song' | 'show' | 'video';
}) {
  const stages: readonly string[] = STAGES_BY_TYPE[type];
  const at = stageIndex(type, stage);
  return (
    <section aria-label={type === 'show' ? 'Where the show is' : type === 'video' ? 'Where the video is' : 'Where the song is'} className={`${card} px-3.5 py-3 lg:px-5 lg:py-4 ${className}`}>
      <ol className="grid gap-1" style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }}>
        {stages.map((name, index) => {
          const now = index === at;
          const done = index < at;
          const label = projectStageLabel(name) ?? name;
          return (
            <li key={name}>
              <button
                type="button"
                disabled={disabled || now}
                onClick={() => onPick(name)}
                aria-current={now ? 'step' : undefined}
                aria-label={`${label}${now ? ', now' : done ? ', done' : ''}`}
                className="motion-focus group flex min-h-11 w-full flex-col justify-center gap-1.5 rounded-lg px-0.5 text-left disabled:cursor-default"
              >
                <span
                  aria-hidden
                  className={`block h-1.5 w-full rounded-full transition-colors ${
                    index <= at ? 'bg-brand' : 'bg-stroke-strong group-hover:bg-content-tertiary group-disabled:group-hover:bg-stroke-strong'
                  }`}
                />
                <span
                  aria-hidden
                  className={`block truncate text-[11.5px] lg:text-xs ${
                    now ? 'font-semibold text-content-primary' : 'text-content-secondary'
                  }`}
                >
                  {label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** One fact tile ("Tempo and key", "Splits"): the whole tile edits it. */
export function FactTile({ label, value, empty, onEdit }: { label: string; value: string | null; empty: string; onEdit: () => void }) {
  return (
    <button
      type="button"
      onClick={onEdit}
      className={`${card} motion-focus block w-full px-3.5 py-3 text-left transition-colors hover:bg-bg-hover lg:px-4`}
    >
      <span className="block text-[12.5px] text-content-secondary">{label}</span>
      <span className={`mt-0.5 block truncate text-[17px] tabular-nums ${value ? 'font-display text-content-primary' : 'text-content-tertiary'}`}>
        {value ?? empty}
      </span>
    </button>
  );
}

/** Get feedback (decision 1, 4 Dec 2026): a button on the project, not a project of its own. */
export function FeedbackCard({
  line,
  busy,
  onShare,
  className = '',
}: {
  line: string;
  busy: boolean;
  onShare: () => void;
  className?: string;
}) {
  return (
    <section className={`${card} flex items-center justify-between gap-3 px-3.5 py-3 lg:px-5 lg:py-4 ${className}`}>
      <div className="min-w-0">
        <h2 className="font-display text-base text-content-primary lg:text-lg">Get feedback</h2>
        <p className="text-[13px] text-content-secondary">{line}</p>
      </div>
      <button
        type="button"
        onClick={onShare}
        disabled={busy}
        className="motion-focus motion-press inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-stroke-strong px-3.5 text-[13px] font-semibold text-content-primary transition-colors hover:bg-bg-hover disabled:opacity-50"
      >
        {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Share2 aria-hidden className="size-4" />}
        Share
      </button>
    </section>
  );
}
