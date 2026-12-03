'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Disc3, Upload } from '@/components/icons';
import { SongPlayer } from '@/components/songs/SongPlayer';
import { SongTile } from '@/components/songs/SongTile';
import { SongPickSheet, SongUploadSheet, songAuthToken, streamSrc } from '@/components/songs/SongSheets';
import { NO_SMART_LINK, defaultPickedSong, songMetaLine, type SongFileSummary, type SongSummary } from '@/lib/songs/rules';

// The Song row in Send to curators (#1501, mock docs/mocks/pitch-pick-song).
// It replaced the pasted song link: the artist picks a song on the rollout, or
// uploads it here when it is not in Urganize yet. A rollout that is out sends
// its smart link (Altlink) instead, never a pasted link (Oyin, 3 Dec 2026).

export type PitchSongChoice = {
  songId: string | null;
  title: string;
  /** The smart link, when the rollout is out and has no songs listed. */
  smartLinkUrl: string | null;
  ready: boolean;
  /** Why Send waits, for the error under the card. */
  problem: string;
};

type SongsPayload = { songs: SongSummary[]; out: boolean; smartLinkUrl: string | null; defaultTitle: string };

export const ADD_YOUR_SONG = 'Add your song first.';

export function PitchSongField({
  releaseId,
  rolloutTitle,
  onChange,
  desk = false,
}: {
  releaseId: string;
  rolloutTitle: string;
  onChange: (choice: PitchSongChoice) => void;
  desk?: boolean;
}) {
  const [data, setData] = useState<SongsPayload | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [sheet, setSheet] = useState<null | { kind: 'pick' } | { kind: 'upload'; song: SongSummary | null }>(null);

  const load = useCallback(async () => {
    setFailed(false);
    const token = await songAuthToken();
    if (!token) {
      setFailed(true);
      return;
    }
    try {
      const response = await fetch(`/api/releases/${releaseId}/songs`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => null)) as SongsPayload | null;
      if (!response.ok || !payload || !Array.isArray(payload.songs)) {
        setFailed(true);
        return;
      }
      setData(payload);
      setPicked((current) => defaultPickedSong(payload.songs, current));
    } catch {
      setFailed(true);
    }
  }, [releaseId]);

  useEffect(() => {
    void load();
  }, [load]);

  const song = data?.songs.find((entry) => entry.id === picked) ?? null;

  useEffect(() => {
    if (!data) {
      onChange({ songId: null, title: rolloutTitle, smartLinkUrl: null, ready: false, problem: ADD_YOUR_SONG });
      return;
    }
    if (data.out) {
      onChange({
        songId: song?.id ?? null,
        title: song?.title ?? rolloutTitle,
        smartLinkUrl: data.smartLinkUrl,
        ready: Boolean(data.smartLinkUrl),
        problem: data.smartLinkUrl ? '' : NO_SMART_LINK,
      });
      return;
    }
    onChange({
      songId: song?.id ?? null,
      title: song?.title ?? rolloutTitle,
      smartLinkUrl: null,
      ready: Boolean(song?.file),
      problem: song?.file ? '' : ADD_YOUR_SONG,
    });
  }, [data, onChange, rolloutTitle, song]);

  const createSong = async (title: string): Promise<{ songId: string } | { error: string }> => {
    const token = await songAuthToken();
    if (!token) return { error: 'Sign in again to add a song.' };
    try {
      const response = await fetch(`/api/releases/${releaseId}/songs`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      const payload = (await response.json().catch(() => ({}))) as Partial<SongsPayload> & { songId?: string; error?: string };
      if (!response.ok || !payload.songId) return { error: payload.error || 'Could not add the song.' };
      if (Array.isArray(payload.songs)) setData((current) => (current ? { ...current, songs: payload.songs as SongSummary[] } : current));
      return { songId: payload.songId };
    } catch {
      return { error: 'Could not reach Urganize. Check your network.' };
    }
  };

  const uploaded = (songId: string, file: SongFileSummary) => {
    setData((current) =>
      current ? { ...current, songs: current.songs.map((entry) => (entry.id === songId ? { ...entry, file } : entry)) } : current
    );
    setPicked(songId);
    setSheet(null);
    void load();
  };

  const frame = desk ? 'px-4 py-3' : 'px-4 py-3';
  const sheets = (
    <>
      {sheet?.kind === 'pick' && data ? (
        <SongPickSheet
          rolloutTitle={rolloutTitle}
          songs={data.songs}
          out={data.out}
          value={picked}
          onPick={(id) => {
            setPicked(id);
            setSheet(null);
          }}
          onUpload={(entry) => setSheet({ kind: 'upload', song: entry })}
          onAdd={() => setSheet({ kind: 'upload', song: null })}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet?.kind === 'upload' ? (
        <SongUploadSheet
          initialTitle={sheet.song?.title ?? (data && data.songs.length > 0 ? '' : data?.defaultTitle || rolloutTitle)}
          titleEditable={!sheet.song}
          songId={sheet.song?.id ?? null}
          createSong={createSong}
          onUploaded={uploaded}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </>
  );

  if (failed) {
    return (
      <div className={frame}>
        <p className="text-[15px] font-semibold text-content-primary">Could not load your songs.</p>
        <button type="button" onClick={() => void load()} className="motion-focus min-h-11 text-sm font-semibold text-brand hover:underline">
          Try again
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className={`flex items-center gap-3 ${frame}`} aria-hidden="true">
        <span className="h-11 w-11 shrink-0 animate-pulse rounded-lg bg-content-primary/10" />
        <span className="flex-1 space-y-1.5">
          <span className="block h-3 w-10 animate-pulse rounded bg-content-primary/10" />
          <span className="block h-4 w-32 animate-pulse rounded bg-content-primary/10" />
          <span className="block h-3 w-24 animate-pulse rounded bg-content-primary/10" />
        </span>
      </div>
    );
  }

  // Not out and no song at all: the empty state, one button.
  if (!data.out && data.songs.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-lg bg-brand/10 text-brand">
            <Disc3 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[15px] font-semibold text-content-primary">Add your song first</p>
            <p className="text-[13px] text-content-secondary">Curators play it right here. MP3 or WAV.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSheet({ kind: 'upload', song: null })}
          className={`motion-press inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-[15px] font-semibold text-content-inverse hover:bg-brand-hover ${desk ? '' : 'w-full'}`}
        >
          <Upload className="h-4 w-4" />
          Upload the song
        </button>
        <p className={`text-[13px] text-content-secondary ${desk ? '' : 'w-full text-center'}`}>
          Once it is out, pitches send your smart link instead.
        </p>
        {sheets}
      </div>
    );
  }

  const title = song?.title ?? rolloutTitle;
  const canChange = data.songs.length > 0;
  return (
    <div>
      <div className={`flex items-center gap-3 ${frame}`}>
        <SongTile title={title} index={Math.max(0, data.songs.findIndex((entry) => entry.id === song?.id))} />
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] text-content-secondary">Song</span>
          <span className="block truncate text-[15px] font-semibold text-content-primary">{title}</span>
          <span className="block font-mono text-[12px] text-content-secondary">
            {song ? songMetaLine(song, data.out) : 'Out · sends your smart link'}
          </span>
        </span>
        {!data.out && song?.file ? <SongPlayer src={streamSrc(song.file)} title={song.title} /> : null}
        {!data.out && song && !song.file ? (
          <button
            type="button"
            onClick={() => setSheet({ kind: 'upload', song })}
            className="motion-press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-stroke-default px-3 text-[13px] font-medium text-content-primary"
          >
            <Upload className="h-4 w-4" />
            Upload
          </button>
        ) : null}
        {canChange ? (
          <button
            type="button"
            onClick={() => setSheet({ kind: 'pick' })}
            className="motion-focus inline-flex h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-[13px] font-medium text-content-primary hover:bg-content-primary/[0.05]"
          >
            Change
            <ChevronDown className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      {data.out && !data.smartLinkUrl ? (
        <p className="mx-4 mb-3 rounded-lg bg-status-warning/10 px-3 py-2 text-[13px] text-content-primary">
          {NO_SMART_LINK}{' '}
          <Link href={`/dashboard/distribute/${releaseId}?tab=link`} className="font-semibold text-brand underline-offset-2 hover:underline">
            Set up your smart link
          </Link>
        </p>
      ) : null}
      {sheets}
    </div>
  );
}
