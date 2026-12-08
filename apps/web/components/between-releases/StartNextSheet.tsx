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
import { fetchArtistRecords, patchRecord, startRecord } from '@/lib/next-records-client';
import { lagosToday } from '@/lib/next-records';
import type { RecordSummary } from '@/lib/next-records';
import { isUntitledRecord } from '@/components/artists/ArtistRecordsCard';
import { useArtistRosterStore } from '@/stores/useArtistRosterStore';

/** What a new project can be (#1389, mock screen 2). "release" is not a
 *  project row: it hands over to the rollout create form. */
type Choice = 'idea' | 'song' | 'release' | 'video' | 'deal' | 'show';
// Music video and Brand deal join this list when their pages are built (#1389
// build steps 4 and 5); until then they would open a song's page.
const CHOICES: ReadonlyArray<readonly [Choice, string]> = [
  ['idea', 'Just an idea'],
  ['song', 'Song'],
  ['release', 'Drop'],
  // A show (#1623): Chappi plans the prep for it from its day.
  ['show', 'Show'],
  ['video', 'Music video'],
];

/**
 * New project (#1389, mock screen 2; was "Start the next one", URG-280 and
 * #1074). Name first, then what it is, starting on "Just an idea" so nobody
 * has to decide straight after a session. A Release hands over to the rollout
 * form (`onRelease`); without that, the Release choice is not offered. A video
 * or deal can say which song it is for.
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
  const [choice, setChoice] = useState<Choice>('idea');
  const [songs, setSongs] = useState<RecordSummary[]>([]);
  const [forSong, setForSong] = useState<string>('');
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
  // A video or deal can be "for" one of this artist's songs.
  const wantsSong = choice === 'video' || choice === 'deal';
  useEffect(() => {
    if (!wantsSong || !artistId) return;
    let live = true;
    void fetchArtistRecords(artistId).then((list) => {
      if (live) setSongs((list ?? []).filter((r) => (r.type ?? 'song') === 'song'));
    });
    return () => {
      live = false;
    };
  }, [wantsSong, artistId]);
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
      ...(wantsSong && forSong ? { linkedProjectId: forSong } : {}),
    });
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
      return;
    }
    // The day goes in as a detail, which builds the prep plan. If it fails the
    // show still exists and its page asks for the day again.
    if (choice === 'show') await patchRecord(result.record.id, { details: { show_date: showDate } });
    captureAnalyticsEvent({ name: 'project_started', properties: { source, stage: choice } });
    onClose();
    router.push(projectHref(artistId, result.record.id));
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[220] flex items-end justify-center bg-black/60 sm:items-center sm:px-4" role="presentation">
      <button type="button" aria-hidden="true" tabIndex={-1} className="absolute inset-0" onClick={() => !busy && onClose()} />
      <DialogPanel
        label="New project"
        initialFocus="first"
        onClose={() => !busy && onClose()}
        className="relative w-full rounded-t-[20px] border border-stroke-default bg-bg-surface px-4 pb-[calc(1.75rem+env(safe-area-inset-bottom))] pt-5 sm:max-w-[440px] sm:rounded-[20px] sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-xl text-content-primary">What are we working on?</h2>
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
            maxLength={140}
            placeholder={choice === 'show' ? 'Where is the show? For example Hard Rock, Lagos' : 'A name, or leave it for later'}
            data-autofocus
            onChange={(event) => setTitle(event.target.value)}
            className="motion-focus h-11 w-full rounded-[10px] border border-stroke-control bg-bg-base px-3 text-sm text-content-primary placeholder:text-content-tertiary focus:border-stroke-strong focus:outline-none"
          />
        </label>

        {artists.length > 0 ? (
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
          <legend className="text-[13px] text-content-secondary">What is it?</legend>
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

        {wantsSong && songs.length > 0 ? (
          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] text-content-secondary">For which song?</span>
            <select
              value={forSong}
              onChange={(event) => setForSong(event.target.value)}
              className="motion-focus h-11 w-full rounded-[10px] border border-stroke-control bg-bg-base px-3 text-sm text-content-primary focus:border-stroke-strong focus:outline-none"
            >
              <option value="">Not for one song</option>
              {songs.map((song) => (
                <option key={song.id} value={song.id}>
                  {isUntitledRecord(song.title) ? 'Untitled project' : song.title}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {error ? (
          <p role="alert" className="mt-3 text-sm text-status-error">
            {error}
          </p>
        ) : null}

        <Button className="mt-5 w-full" size="lg" isLoading={busy} onClick={() => void start()}>
          {choice === 'release' ? 'Plan the drop' : 'Start the project'}
        </Button>
      </DialogPanel>
    </div>,
    document.body
  );
}
