'use client';

// Answers, on credits (URG-345; approved v2 mocks, Oct 17, 2026). Grouped by
// curator since Dec 2026 (#1552): the face and name once, then one row per
// playlist and what happened. Answered (with
// the reply), days left while a paid-tier pitch waits, or "Credits back" when
// the curator missed the 7 days and the credits came home.

import type { SentPitch } from '@/types/pitching';
import {
  ANSWERED,
  CREDITS_BACK,
  WAITING,
  answersCount,
  daysLeft,
  daysLeftLabel,
  refundedLine,
} from '@/lib/pitch-credits';
import { groupPitchesByCurator, playlistCountLabel } from '@/lib/pitch-groups';
import { CuratorFace } from './CuratorFace';

const isAnswered = (pitch: SentPitch): boolean => pitch.status === 'added' || pitch.status === 'passed';

function outcomeLine(pitch: SentPitch): string {
  if (pitch.status === 'added') return 'Added';
  if (pitch.status === 'passed') return 'Not added';
  if (pitch.status === 'listened') return 'Listened';
  return '';
}

export function CreditAnswers({ pitches }: { pitches: SentPitch[] }) {
  const answered = pitches.filter(isAnswered).length;
  return (
    <section aria-label="Answers" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-xl text-content-primary">Answers</h3>
        <p className="text-[13px] text-content-primary/55">{answersCount(answered, pitches.length)}</p>
      </div>
      <div className="space-y-3">
        {groupPitchesByCurator(pitches).map((group) => (
          <div key={group.key} className="overflow-hidden rounded-2xl bg-bg-surface">
            <div className="flex items-center gap-3 px-4 pb-1 pt-3">
              <CuratorFace name={group.curatorName} photoUrl={group.curatorPhotoUrl} size={40} />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-content-primary">{group.curatorName}</p>
                <p className="text-[13px] text-content-secondary">{playlistCountLabel(group.pitches.length)}</p>
              </div>
            </div>
            <ul>
              {group.pitches.map((pitch, index) => (
                <AnswerRow key={pitch.id} pitch={pitch} first={index === 0} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function AnswerRow({ pitch, first }: { pitch: SentPitch; first: boolean }) {
  const answered = isAnswered(pitch);
  const expired = pitch.status === 'expired';
  const charged = pitch.creditsCharged ?? 0;
  const waitingPaid = !answered && !expired && charged > 0 && Boolean(pitch.responseDueAt);
  const outcome = outcomeLine(pitch);
  const sub = expired ? refundedLine(charged) : answered ? outcome : '';

  // The curator's name is on the group's line above, so the row leads with the playlist.
  return (
    <li className="px-4">
      <div className={`min-w-0 py-3 ${first ? '' : 'border-t border-content-primary/10'}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[15px] text-content-primary">{pitch.playlistName}</p>
            {sub ? <p className="truncate text-[13px] text-content-secondary">{sub}</p> : null}
          </div>
          {answered ? (
            <span className="shrink-0 rounded-full bg-brand/15 px-2.5 py-0.5 text-[12px] font-semibold text-brand">
              {ANSWERED}
            </span>
          ) : expired ? (
            <span className="shrink-0 rounded-full bg-status-warning/15 px-2.5 py-0.5 text-[12px] font-semibold text-status-warning">
              {CREDITS_BACK}
            </span>
          ) : (
            <span className="shrink-0 text-[13px] text-content-primary/55">
              {waitingPaid ? daysLeftLabel(daysLeft(pitch.responseDueAt)) : outcome || WAITING}
            </span>
          )}
        </div>
        {answered && pitch.reply ? (
          <p className="mt-1.5 whitespace-pre-wrap break-words text-[15px] text-content-primary/80">{pitch.reply}</p>
        ) : null}
      </div>
    </li>
  );
}
