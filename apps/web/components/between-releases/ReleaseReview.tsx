'use client';

import { useEffect, useId, useState } from 'react';
import { Button } from '@urganize/ui';
import { captureAnalyticsEvent } from '@/lib/analytics/client';
import { REVIEW_ANSWER_MAX_LENGTH, REVIEW_QUESTIONS, reviewSummaryLine, type ReleaseReviewView } from '@/lib/release-review';
import { useReleaseReview } from './useReleaseReview';

/**
 * The post-release review on the rollout page (URG-253; reshaped 2026-12-04, #1527, mock v4
 * approved by Oyin). Renders nothing before the review opens (28 days after release day, or
 * every activity done).
 *
 * Four things only, so it reads at a glance: a title, one sentence, one optional question and
 * a Done button. No icons, no boxes inside the card, no links, and no push to start the next
 * rollout (founder call: people should not be pressured into one). After Done it shrinks to one
 * line that stays on the rollout as a record, with an Edit button to open it again.
 */

const CARD =
  'max-w-2xl rounded-xl border border-stroke-subtle bg-bg-surface/60 shadow-[0_6px_16px_rgb(26_22_17/0.06)] backdrop-blur-[14px]';

export function ReleaseReview({ releaseId }: { releaseId: string; artistId?: string | null }) {
  const { state, reload, saveAnswers, setDismissed, saving, saveError } = useReleaseReview(releaseId);

  if (state.status === 'none') return null;
  if (state.status === 'loading') return <ReviewSkeleton />;
  if (state.status === 'error') {
    return (
      <div className={`${CARD} flex items-center justify-between gap-3 p-5`}>
        <p className="text-sm text-content-secondary">Couldn&apos;t load the review.</p>
        <Button variant="secondary" size="sm" onClick={() => void reload()}>
          Try again
        </Button>
      </div>
    );
  }
  return (
    <ReviewBody
      review={state.review}
      saving={saving}
      saveError={saveError}
      onSave={saveAnswers}
      onDismiss={setDismissed}
    />
  );
}

function ReviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the review" className={`${CARD} animate-pulse p-6`}>
      <div className="h-6 w-1/2 rounded-md bg-bg-hover" />
      <div className="mt-3 h-4 w-4/5 rounded-md bg-bg-hover" />
      <div className="mt-6 h-4 w-2/5 rounded-md bg-bg-hover" />
      <div className="mt-2 h-11 w-full rounded-lg bg-bg-hover" />
      <div className="mt-5 h-11 w-24 rounded-full bg-bg-hover" />
    </div>
  );
}

function ReviewBody({
  review,
  saving,
  saveError,
  onSave,
  onDismiss,
}: {
  review: ReleaseReviewView;
  saving: boolean;
  saveError: string;
  onSave: (answers: ReleaseReviewView['answers']) => Promise<boolean>;
  onDismiss: (dismissed: boolean) => Promise<boolean>;
}) {
  const headingId = useId();
  const inputId = useId();
  const saved = review.answers.change ?? '';
  const [note, setNote] = useState(saved);
  const [editing, setEditing] = useState(false);
  useEffect(() => setNote(review.answers.change ?? ''), [review.answers.change]);

  useEffect(() => {
    captureAnalyticsEvent({
      name: 'release_review_viewed',
      properties: { thin: review.thin, total: review.numbers.total, done: review.numbers.done },
    });
  }, [review.releaseId, review.thin, review.numbers.total, review.numbers.done]);

  // Closed: one quiet line, kept on the rollout as a record.
  if (review.dismissed && !editing) {
    return (
      <section aria-labelledby={headingId} className={`${CARD} flex items-center justify-between gap-3 px-4 py-3`}>
        <div className="min-w-0">
          <h2 id={headingId} className="text-[15px] font-medium text-content-primary">
            Reviewed
          </h2>
          {saved ? <p className="truncate text-[13px] text-content-secondary">Next time: {saved}</p> : null}
        </div>
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          Edit
        </Button>
      </section>
    );
  }

  const done = async () => {
    const trimmed = note.trim();
    if (trimmed !== saved.trim()) {
      const ok = await onSave({ ...review.answers, change: trimmed });
      if (!ok) return;
      captureAnalyticsEvent({ name: 'release_review_answered', properties: { thin: review.thin } });
    }
    if (!review.dismissed) {
      const ok = await onDismiss(true);
      if (!ok) return;
    }
    setEditing(false);
  };

  return (
    <section aria-labelledby={headingId} className={`${CARD} flex flex-col gap-5 p-5 sm:p-6`} data-review-card>
      <div className="flex flex-col gap-1.5">
        <h2 id={headingId} className="font-display text-[22px] leading-tight text-content-primary">
          How did {review.title} go?
        </h2>
        <p className="text-[15px] leading-relaxed text-content-secondary">{reviewSummaryLine(review)}</p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-[15px] font-medium text-content-primary">
          {REVIEW_QUESTIONS.change}
        </label>
        <input
          id={inputId}
          type="text"
          value={note}
          maxLength={REVIEW_ANSWER_MAX_LENGTH}
          placeholder="Optional"
          onChange={(event) => setNote(event.target.value)}
          className="motion-focus h-11 w-full rounded-lg border border-stroke-control bg-bg-surface/50 px-3 text-[15px] text-content-primary placeholder:text-content-tertiary focus:border-content-secondary focus:outline-none"
        />
      </div>

      {saveError ? (
        <p role="alert" className="text-sm text-status-error">
          {saveError}
        </p>
      ) : null}

      <div>
        <Button className="w-full sm:w-auto" isLoading={saving} onClick={() => void done()}>
          Done
        </Button>
      </div>
    </section>
  );
}
