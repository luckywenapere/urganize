'use client';

// The desktop Pitch tab's own pieces (#1215, part of #1175; approved mock
// docs/mocks/pitch-desktop). Presentational only: CreditPitchPicker keeps
// every bit of state and every payment path, and hands these what to show.
//
// - CuratorRows: one card with the platform chips and the pick list, each
//   curator once with their playlists under them (CuratorPickList, #1736).
// - SummaryCard: the dark card on the right that adds up the credits as rows
//   are ticked, shows what the team holds, and holds the one send button.
// - SentCard: this rollout's real sent pitches and what came back.
//
// Phones never mount these: PitchScene picks the desktop layout from `lg` up.

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Loader2 } from '@/components/icons';
import type { BrowsablePlaylist, PitchPlatform, SentPitch } from '@/types/pitching';
import { PITCH_PLATFORM_LABELS } from '@/lib/pitching';
import {
  ANSWERED,
  CREDITS_BACK,
  EMPTY_PLATFORM_LINE,
  PITCH_MORE,
  SENT_NOTE,
  SENT_NOTE_FREE,
  TOP_UP_AND_SEND,
  WAITING,
  daysLeft,
  daysLeftLabel,
  emptyPlatform,
  refundedLine,
  sendButtonLabel,
  sentReceipt,
  sentTitle,
} from '@/lib/pitch-credits';
import {
  NOTHING_PICKED_LINE,
  pickPromise,
  creditsAmount,
  pitchesPicked,
  sentDayLabel,
  shortLine,
  summaryLineName,
  type PitchSummary,
} from '@/lib/pitch-summary';
import { CuratorPickListSkeleton } from '@/components/loading/CuratorPickListSkeleton';
import { CuratorFace } from './CuratorFace';
import { CuratorPickList } from './CuratorPickList';

const INK = 'bg-[#1d2a21] text-[#f5f0e6]';
const ON_INK_SOFT = 'text-[#f5f0e6]/70';

export function CuratorRows({
  platforms,
  platform,
  onPlatform,
  playlists,
  visible,
  selected,
  onToggle,
  loadError,
  onRetry,
  loadErrorText,
}: {
  platforms: readonly PitchPlatform[];
  platform: PitchPlatform | '';
  onPlatform: (platform: PitchPlatform) => void;
  playlists: BrowsablePlaylist[] | null;
  visible: BrowsablePlaylist[];
  selected: string[];
  onToggle: (playlistId: string) => void;
  loadError: boolean;
  onRetry: () => void;
  loadErrorText: string;
}) {
  const platformLabel = platform ? PITCH_PLATFORM_LABELS[platform] : '';
  return (
    <div className="rounded-2xl border border-stroke-default bg-bg-surface overflow-hidden pt-4">
      <div role="radiogroup" aria-label="Platform" className="flex flex-wrap gap-2 px-5 pb-3">
        {platforms.map((entry) => {
          const active = entry === platform;
          return (
            <button
              key={entry}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onPlatform(entry)}
              className={`motion-focus inline-flex h-8 items-center rounded-full px-3 text-[13px] transition-colors ${
                active
                  ? 'bg-content-primary font-semibold text-bg-base'
                  : 'border border-stroke-control font-medium text-content-secondary hover:text-content-primary'
              }`}
            >
              {PITCH_PLATFORM_LABELS[entry]}
            </button>
          );
        })}
      </div>

      {loadError ? (
        <div className="border-t border-stroke-subtle px-5 py-6">
          <p className="text-sm font-semibold text-content-primary" role="alert">
            {loadErrorText}
          </p>
          <button type="button" onClick={onRetry} className="motion-focus mt-1 min-h-10 text-sm font-semibold text-brand hover:underline">
            Try again
          </button>
        </div>
      ) : !playlists ? (
        <div className="border-t border-stroke-subtle" role="status" aria-label="Loading curators">
          <CuratorPickListSkeleton />
        </div>
      ) : visible.length === 0 ? (
        <div className="border-t border-stroke-subtle px-5 py-8 text-center">
          <p className="text-[15px] font-semibold text-content-primary">{emptyPlatform(platformLabel)}</p>
          <p className="mt-0.5 text-[13px] text-content-secondary">{EMPTY_PLATFORM_LINE}</p>
        </div>
      ) : (
        <div className="border-t border-stroke-subtle">
          <CuratorPickList playlists={visible} selected={selected} onToggle={onToggle} label={`${platformLabel} curators`} />
        </div>
      )}
    </div>
  );
}

export type DeskSent = { count: number; charged: number; balance: number | null };

export function SummaryCard({
  summary,
  sending,
  status,
  atLimit,
  sent,
  onSend,
  onMore,
}: {
  summary: PitchSummary;
  sending: boolean;
  status: string;
  atLimit: boolean;
  sent: DeskSent | null;
  onSend: () => void;
  onMore: () => void;
}) {
  if (sent && summary.count === 0) {
    return (
      <div className={`rounded-2xl p-5 ${INK}`} role="status">
        <p className={`text-[11px] font-semibold uppercase tracking-[0.1em] ${ON_INK_SOFT}`}>Your pitch</p>
        <h3 className="mt-1.5 font-display text-[22px] leading-7">{sentTitle(sent.count)}</h3>
        {sent.balance !== null ? <p className={`mt-1 text-sm ${ON_INK_SOFT}`}>{sentReceipt(sent.charged, sent.balance)}</p> : null}
        <p className={`mt-3 text-xs leading-4 ${ON_INK_SOFT}`}>{sent.charged > 0 ? SENT_NOTE : SENT_NOTE_FREE}</p>
        <button
          type="button"
          onClick={onMore}
          className="motion-focus motion-press mt-4 inline-flex h-11 w-full items-center justify-center rounded-full bg-[#f5f0e6] text-sm font-semibold text-[#1d2a21]"
        >
          {PITCH_MORE}
        </button>
      </div>
    );
  }

  const { count, lines, total, balance, short } = summary;
  const label = short > 0 ? TOP_UP_AND_SEND : sendButtonLabel(count);
  const promise = pickPromise(count, total);
  const row = 'flex items-baseline justify-between gap-3 border-t border-[#f5f0e6]/[0.14] py-2 first:border-t-0';

  return (
    <div className={`rounded-2xl p-5 ${INK}`}>
      <p className={`text-[11px] font-semibold uppercase tracking-[0.1em] ${ON_INK_SOFT}`}>Your pitch</p>
      <h3 className="mt-1.5 font-display text-[22px] leading-7" aria-live="polite">
        {pitchesPicked(count, lines.length)}
      </h3>
      {count === 0 ? <p className={`mt-1 text-sm ${ON_INK_SOFT}`}>{NOTHING_PICKED_LINE}</p> : null}

      <dl className="mt-3 text-sm">
        {lines.map((line) => (
          <div key={line.id} className={row}>
            <dt className={`min-w-0 truncate ${ON_INK_SOFT}`}>{summaryLineName(line)}</dt>
            <dd className="shrink-0 font-semibold tabular-nums">{line.credits > 0 ? line.credits.toLocaleString('en') : 'Free'}</dd>
          </div>
        ))}
        {count > 0 ? (
          <div className={row}>
            <dt className={ON_INK_SOFT}>Total</dt>
            <dd className="font-semibold tabular-nums">{creditsAmount(total)}</dd>
          </div>
        ) : null}
        {balance !== null ? (
          <div className={row}>
            <dt className={ON_INK_SOFT}>You have</dt>
            <dd className="font-semibold tabular-nums">
              {balance.toLocaleString('en')} {balance === 1 ? 'credit' : 'credits'}
            </dd>
          </div>
        ) : null}
      </dl>

      {short > 0 ? (
        <p className="mt-2 text-sm font-semibold text-[#ffcf8a]" role="status">
          {shortLine(short)} Top up and your pitches send once you pay.
        </p>
      ) : null}
      {atLimit ? <p className="mt-2 text-sm font-semibold text-[#ffcf8a]">10 pitches are waiting. Wait for a reply first.</p> : null}
      {status ? (
        <p className={`mt-2 text-sm ${ON_INK_SOFT}`} aria-live="polite">
          {status}
        </p>
      ) : null}

      <button
        type="button"
        onClick={onSend}
        disabled={count === 0 || atLimit || sending}
        className="motion-focus motion-press mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#f5f0e6] text-sm font-semibold text-[#1d2a21] transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
      >
        {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {label}
      </button>
      {promise ? <p className={`mt-3 text-xs leading-4 ${ON_INK_SOFT}`}>{promise}</p> : null}
    </div>
  );
}

const isAnswered = (pitch: SentPitch): boolean => pitch.status === 'added' || pitch.status === 'passed';

function outcome(pitch: SentPitch): string {
  if (pitch.status === 'added') return 'Added';
  if (pitch.status === 'passed') return 'Not added';
  if (pitch.status === 'listened') return 'Listened';
  return '';
}

/** One sent pitch: who, which playlist and when, then what came back. */
function SentRow({ pitch }: { pitch: SentPitch }) {
  const answered = isAnswered(pitch);
  const expired = pitch.status === 'expired';
  const charged = pitch.creditsCharged ?? 0;
  const waitingPaid = !answered && !expired && charged > 0 && Boolean(pitch.responseDueAt);
  const sub = expired
    ? refundedLine(charged)
    : [pitch.playlistName, sentDayLabel(pitch.createdAt)].filter(Boolean).join(' · ');
  const pill = answered
    ? { text: `${ANSWERED}${outcome(pitch) ? `, ${outcome(pitch).toLowerCase()}` : ''}`, tone: 'bg-brand/10 text-brand' }
    : expired
      ? { text: CREDITS_BACK, tone: 'bg-status-warning/15 text-status-warning' }
      : {
          text: waitingPaid ? `${WAITING}, ${daysLeftLabel(daysLeft(pitch.responseDueAt)).toLowerCase()}` : outcome(pitch) || WAITING,
          tone: 'bg-bg-elevated text-content-secondary',
        };

  return (
    <li className="flex gap-3 border-t border-stroke-subtle py-3 first:border-t-0">
      <CuratorFace name={pitch.curatorName} photoUrl={pitch.curatorPhotoUrl ?? null} size={32} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-content-primary">{pitch.curatorName}</p>
            <p className="truncate text-xs text-content-secondary">{sub}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2 text-xs font-semibold leading-5 ${pill.tone}`}>{pill.text}</span>
        </div>
        {answered && pitch.reply ? (
          <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-content-primary/80">{pitch.reply}</p>
        ) : null}
      </div>
    </li>
  );
}

export function SentCard({
  pitches,
  loading,
  showInbox,
}: {
  pitches: SentPitch[];
  loading: boolean;
  /** Dual accounts only (the person is also a curator). */
  showInbox: boolean;
}) {
  const answered = pitches.filter(isAnswered).length;
  return (
    <section aria-label="Sent" className="rounded-2xl border border-stroke-default bg-bg-surface px-5 pb-2 pt-3">
      <div className="flex items-baseline justify-between gap-3 pb-2 pt-1">
        <h3 className="font-display text-lg leading-6 text-content-primary">
          Sent{' '}
          <span className="font-sans text-[13px] font-medium text-content-secondary">
            {pitches.length > 0 ? `· ${answered} of ${pitches.length} answered` : '· answers come back here'}
          </span>
        </h3>
        {showInbox ? (
          <Link href="/curator" className="motion-focus text-[13px] font-semibold text-brand hover:underline">
            Curator inbox
          </Link>
        ) : null}
      </div>
      {loading ? (
        <div className="space-y-2 py-3" aria-busy="true" aria-label="Loading sent pitches">
          <span className="block h-3 w-1/2 animate-pulse rounded bg-bg-elevated" />
          <span className="block h-2.5 w-1/3 animate-pulse rounded bg-bg-elevated" />
        </div>
      ) : pitches.length === 0 ? (
        <p className="border-t border-stroke-subtle py-4 text-sm text-content-secondary">
          Nothing sent yet. Who you pitch and what they say shows up here.
        </p>
      ) : (
        <ul>
          {pitches.map((pitch) => (
            <SentRow key={pitch.id} pitch={pitch} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Left and right columns, 360 on the right, one content width of 1120. */
export function PitchDeskGrid({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="mx-auto mt-6 grid w-full max-w-[1120px] grid-cols-[minmax(0,1fr)_340px] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-4">{left}</div>
      <div className="sticky top-4 space-y-4">{right}</div>
    </div>
  );
}

/** The whole page while it first loads: one copy in components/loading, shared with WorkspaceSkeleton (#1550). */
export { PitchDeskSkeleton } from '@/components/loading/PitchDeskSkeleton';
