'use client';

// The next show on Home (#1623, mock screens 1 and 2): the day and the venue,
// this week's prep step with Done, and one tip from Chappi. For a week after a
// show it asks how it went instead (#1678). Renders nothing
// while it loads and when there is no show coming, like Out now, so Home
// never reserves space for a card most people will not have.

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { projectHref } from '@/lib/artist-page';
import { setProjectTaskDone } from '@/lib/project-tasks-client';
import { countdownLabel, showDayLabel } from '@/lib/shows/questions';
import { formatSessionDay, lagosToday } from '@/lib/next-records';
import type { NextShow } from '@/lib/shows/next-show-server';

async function fetchNextShow(): Promise<NextShow | null> {
  try {
    const { data } = await supabase.auth.getSession();
    const response = await fetch('/api/shows/next', {
      headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` },
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { show?: NextShow | null };
    return payload.show ?? null;
  } catch {
    return null;
  }
}

export function NextShowCard({ className = '' }: { className?: string }) {
  const [show, setShow] = useState<NextShow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => fetchNextShow().then(setShow), []);
  useEffect(() => {
    let live = true;
    void fetchNextShow().then((next) => {
      if (live) setShow(next);
    });
    return () => {
      live = false;
    };
  }, []);

  if (!show) return null;
  if (show.askDebrief) {
    return (
      <section
        aria-label="How the show went"
        className={`flex items-center justify-between gap-3 rounded-2xl border border-stroke-default bg-bg-surface px-4 py-3.5 lg:px-5 lg:py-4 ${className}`}
      >
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-content-secondary">
            {showDayLabel(show.showDate)}
            {show.artistName ? ` · ${show.artistName}` : ''}
          </p>
          <h2 className="mt-0.5 text-[20px] font-semibold text-content-primary">How did {show.venue ?? 'the show'} go?</h2>
        </div>
        <Link
          href={projectHref(show.artistId, show.id)}
          className="motion-focus motion-press inline-flex min-h-11 shrink-0 items-center rounded-full bg-content-primary px-5 text-sm font-medium text-content-inverse"
        >
          Answer
        </Link>
      </section>
    );
  }
  const today = lagosToday();
  const countdown = countdownLabel(show.showDate, today);
  const step = show.nextStep;

  const done = async () => {
    if (!step) return;
    setBusy(true);
    setError('');
    const result = await setProjectTaskDone(step.taskId, true);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    void load();
  };

  return (
    <section
      aria-label={`Next show: ${show.venue ?? show.title}`}
      className={`rounded-2xl border border-stroke-default bg-bg-surface px-4 py-3.5 lg:px-5 lg:py-4 ${className}`}
    >
      <Link href={projectHref(show.artistId, show.id)} className="motion-focus block rounded-lg">
        <p className="text-[13px] font-medium text-content-secondary">
          Next show · {showDayLabel(show.showDate)}
          {countdown ? ` · ${countdown}` : ''}
        </p>
        <h2 className="mt-0.5 text-[20px] font-semibold text-content-primary">
          {show.venue ?? show.title}
          {show.artistName ? <span className="font-normal text-content-secondary"> · {show.artistName}</span> : null}
        </h2>
      </Link>
      {step ? (
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="min-w-0 text-[15px] text-content-primary">
            {step.title}
            {step.dueDate ? <span className="text-content-secondary"> · {formatSessionDay(step.dueDate)}</span> : null}
          </p>
          <button
            type="button"
            onClick={() => void done()}
            disabled={busy}
            className="motion-focus motion-press inline-flex min-h-11 shrink-0 items-center rounded-full bg-content-primary px-5 text-sm font-medium text-content-inverse disabled:opacity-50"
          >
            Done
          </button>
        </div>
      ) : (
        <p className="mt-3 text-[15px] text-content-primary">Your prep is done. Have a great show.</p>
      )}
      {show.tip ? <p className="mt-2 text-[13px] text-content-secondary">Chappi: {show.tip}</p> : null}
      {error ? (
        <p role="alert" className="mt-2 text-sm text-status-error">
          {error}
        </p>
      ) : null}
    </section>
  );
}
