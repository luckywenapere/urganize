'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Button } from '@urganize/ui';
import { X } from '@/components/icons';
import { DialogPanel } from '@/components/shared/DialogPanel';
import { captureAnalyticsEvent } from '@/lib/analytics/client';
import { lockBodyScroll } from '@/lib/body-scroll-lock';
import { projectHref } from '@/lib/artist-page';
import { patchRecord, startRecord } from '@/lib/next-records-client';
import { MAX_RECORD_TITLE, lagosToday } from '@/lib/next-records';
import { showDetailsFromForm } from '@/lib/shows/form';
import { closeThenGo } from '@/lib/use-back-to-close';
import { useArtistRosterStore } from '@/stores/useArtistRosterStore';

/** What can be started (songs first, #1618). An idea is a song at its Idea
 *  stage, and a music video is added inside its song, so neither is a choice.
 *  "release" is not a project row: it hands over to the rollout create form. */
type Choice = 'song' | 'release' | 'show';
const CHOICES: ReadonlyArray<readonly [Choice, string]> = [
  ['song', 'Song'],
  // A show (#1623): Chappi plans the prep for it from its day.
  ['show', 'Show'],
  ['release', 'Drop'],
];

/**
 * New song (#1618, mock docs/mocks/song-first; was New project, #1389). One
 * name field, and the song starts at its Idea stage. Opened from an artist's
 * page it never asks which artist. A show is the other thing a team starts
 * here; a Release hands over to the rollout form (`onRelease`) and is only
 * offered when that is passed.
 */
export function StartNextSheet({
  defaultArtistId,
  source = 'review',
  onClose,
  onRelease,
}: {
  defaultArtistId: string | null;
  source?: 'review' | 'home' | 'artist_page';
  onClose: () => void;
  /** Opens the rollout form for this artist. Absent: no Release choice. */
  onRelease?: (artistId: string) => void;
}) {
  const router = useRouter();
  const artists = useArtistRosterStore((state) => state.artists);
  const loadArtists = useArtistRosterStore((state) => state.load);
  const [artistId, setArtistId] = useState<string | null>(defaultArtistId);
  const [title, setTitle] = useState('');
  const [choice, setChoice] = useState<Choice>('song');
  const [showDate, setShowDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void loadArtists();
  }, [loadArtists]);
  useEffect(() => {
    if (!artistId && artists.length > 0) setArtistId(artists[0].id);
  }, [artistId, artists]);
  useEffect(() => lockBodyScroll(), []);
  const choices = onRelease ? CHOICES : CHOICES.filter(([value]) => value !== 'release');

  const start = async () => {
    if (!artistId) {
      setError('Add an artist first, then start their next project.');
      return;
    }
    if (choice === 'release') {
      captureAnalyticsEvent({ name: 'project_started', properties: { source, stage: 'release' } });
      onClose();
      onRelease?.(artistId);
      return;
    }
    if (choice === 'show' && !showDate) {
      setError('Pick the day of the show.');
      return;
    }
    setBusy(true);
    setError('');
    const result = await startRecord(artistId, {
      type: choice,
      ...(title.trim() ? { title: title.trim() } : {}),
      ...(choice === 'song' ? { songStage: 'idea' as const } : {}),
    });
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
      return;
    }
    // The day and the place go in as details, and the day builds the prep plan.
    // If it fails the show still exists and its page asks for both again.
    if (choice === 'show') await patchRecord(result.record.id, { details: showDetailsFromForm(title, showDate) });
    captureAnalyticsEvent({ name: 'project_started', properties: { source, stage: choice } });
    const href = projectHref(artistId, result.record.id);
    closeThenGo(onClose, () => router.push(href));
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[220] flex items-end justify-center bg-black/60 sm:items-center sm:px-4" role="presentation">
      <button type="button" aria-hidden="true" tabIndex={-1} className="absolute inset-0" onClick={() => !busy && onClose()} />
      <DialogPanel
        label={choice === 'show' ? 'New show' : 'New song'}
        initialFocus="first"
        onClose={() => !busy && onClose()}
        className="relative w-full rounded-t-[20px] border border-stroke-default bg-bg-surface px-4 pb-[calc(1.75rem+env(safe-area-inset-bottom))] pt-5 sm:max-w-[440px] sm:rounded-[20px] sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-section text-content-primary">{choice === 'show' ? 'New show' : choice === 'release' ? 'New drop' : 'New song'}</h2>
          <button
            type="button"
            aria-label="Close"
            disabled={busy}
            onClick={onClose}
            className="motion-focus -mr-2 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-content-tertiary hover:bg-bg-hover hover:text-content-primary disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <label className="mt-4 block">
          <span className="sr-only">Name</span>
          <input
            type="text"
            value={title}
            maxLength={MAX_RECORD_TITLE}
            placeholder={choice === 'show' ? 'Where is the show? For example Hard Rock, Lagos' : 'A name, or leave it for later'}
            data-autofocus
            onChange={(event) => setTitle(event.target.value)}
            className="motion-focus h-11 w-full rounded-[10px] border border-stroke-control bg-bg-base px-3 text-sm text-content-primary placeholder:text-content-tertiary focus:border-stroke-strong focus:outline-none"
          />
        </label>

        {/* On an artist's own page the artist is known (#1618). */}
        {artists.length > 1 && source !== 'artist_page' ? (
          <fieldset className="mt-4">
            <legend className="text-[13px] text-content-secondary">Artist</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {artists.map((artist) => (
                <button
                  key={artist.id}
                  type="button"
                  aria-pressed={artist.id === artistId}
                  onClick={() => setArtistId(artist.id)}
                  className={`motion-focus inline-flex h-9 items-center rounded-full border px-3.5 text-[13px] ${
                    artist.id === artistId
                      ? 'border-brand text-brand'
                      : 'border-stroke-default text-content-primary hover:border-stroke-strong'
                  }`}
                >
                  {artist.name}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}


        <fieldset className="mt-4">
          <legend className="sr-only">What is it?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {choices.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={choice === value}
                onClick={() => setChoice(value)}
                className={`motion-focus inline-flex h-9 items-center rounded-full border px-3.5 text-[13px] ${
                  choice === value
                    ? 'border-brand text-brand'
                    : 'border-stroke-default text-content-primary hover:border-stroke-strong'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        {choice === 'show' ? (
          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] text-content-secondary">Day of the show</span>
            <input
              type="date"
              value={showDate}
              min={lagosToday()}
              onChange={(event) => setShowDate(event.target.value)}
              className="motion-focus h-11 w-full rounded-[10px] border border-stroke-control bg-bg-base px-3 text-sm text-content-primary focus:border-stroke-strong focus:outline-none"
            />
          </label>
        ) : null}

        {error ? (
          <p role="alert" className="mt-3 text-sm text-status-error">
            {error}
          </p>
        ) : null}

        <Button className="mt-5 w-full" size="lg" isLoading={busy} onClick={() => void start()}>
          {choice === 'release' ? 'Plan the drop' : 'Start'}
        </Button>
      </DialogPanel>
    </div>,
    document.body
  );
}
