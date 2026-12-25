'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Loader2, Plus, RefreshCw, Upload, X } from '@/components/icons';
import { DialogPanel } from '@/components/shared/DialogPanel';
import { lockBodyScroll } from '@/lib/body-scroll-lock';
import { supabase } from '@/lib/supabase/client';
import { MAX_SONG_TITLE, songMetaLine, type SongFileSummary, type SongSummary } from '@/lib/songs/rules';
import { fileSizeLabel, uploadSongFile, type SongUploadStage } from '@/lib/songs/upload';
import { SongPlayer } from './SongPlayer';
import { SongTile } from './SongTile';

// The song sheets (#1501, mock docs/mocks/pitch-pick-song). A bottom sheet on a
// phone, a centred dialog from lg, the same frame as the top-up sheet.

const PANEL =
  'absolute inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto rounded-t-[22px] bg-bg-surface px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-2 lg:inset-auto lg:left-1/2 lg:top-1/2 lg:w-[460px] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-[18px] lg:p-6';

export function SheetFrame({
  label,
  sub,
  onClose,
  onBack,
  children,
}: {
  label: string;
  sub: string;
  onClose: () => void;
  /** Draws a back arrow, for a step reached from another sheet. */
  onBack?: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => lockBodyScroll(), []);
  return createPortal(
    <div className="fixed inset-0 z-[180]">
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="absolute inset-0 h-full w-full cursor-default bg-black/55" />
      <DialogPanel label={label} onClose={onClose} className={PANEL}>
        <div className="mx-auto mb-3 h-[5px] w-9 rounded-full bg-content-primary/25 lg:hidden" aria-hidden="true" />
        <div className="flex items-start gap-3">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="hit-44 relative motion-focus grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full text-content-primary"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="font-display text-[20px] leading-tight text-content-primary">{label}</p>
            <p className="mt-1 text-[13px] text-content-secondary">{sub}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="hit-44 relative motion-focus grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full bg-content-primary/10 text-content-primary/70 hover:text-content-primary"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        {children}
      </DialogPanel>
    </div>,
    document.body
  );
}

export async function songAuthToken(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token || '';
}

export const streamSrc = (file: SongFileSummary) => `/api/song/${encodeURIComponent(file.token)}/stream`;

/** "Which song?": every song on the rollout. Tap a song to pick it. */
export function SongPickSheet({
  rolloutTitle,
  songs,
  out,
  value,
  onPick,
  onUpload,
  onAdd,
  onClose,
}: {
  rolloutTitle: string;
  songs: SongSummary[];
  out: boolean;
  value: string | null;
  onPick: (songId: string) => void;
  onUpload: (song: SongSummary) => void;
  onAdd: () => void;
  onClose: () => void;
}) {
  return (
    <SheetFrame label="Which song?" sub={`Songs on ${rolloutTitle}`} onClose={onClose}>
      <ul className="mt-4 flex flex-col gap-2" role="radiogroup" aria-label="Songs">
        {songs.map((song, index) => {
          const on = song.id === value;
          const needsFile = !out && !song.file;
          return (
            <li key={song.id}>
              <div
                className={`flex min-h-[60px] items-center gap-3 rounded-xl border px-3 py-2 ${
                  on ? 'border-brand bg-brand/[0.08]' : 'border-stroke-default'
                }`}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => (needsFile ? onUpload(song) : onPick(song.id))}
                  className="motion-focus flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <span
                    aria-hidden="true"
                    className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full ${on ? 'border border-brand' : 'border border-content-primary/30'}`}
                  >
                    {on ? <span className="h-2.5 w-2.5 rounded-full bg-brand" /> : null}
                  </span>
                  <SongTile title={song.title} index={index} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-content-primary">{song.title}</span>
                    <span className="block text-[12.5px] text-content-secondary">{songMetaLine(song, out)}</span>
                  </span>
                </button>
                {needsFile ? (
                  <button
                    type="button"
                    onClick={() => onUpload(song)}
                    className="motion-press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-stroke-default px-3 text-[13px] font-medium text-content-primary"
                  >
                    <Upload className="h-4 w-4" />
                    Upload
                  </button>
                ) : song.file && !out ? (
                  <SongPlayer src={streamSrc(song.file)} title={song.title} />
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={onAdd}
        className="motion-focus mt-2 inline-flex h-11 w-full items-center gap-2 rounded-lg px-3 text-[15px] font-medium text-content-primary hover:bg-content-primary/[0.04]"
      >
        <Plus className="h-4 w-4" />
        Add another song
      </button>
      <p className="mt-1 text-[12.5px] leading-relaxed text-content-secondary">
        {out
          ? 'This drop is out, so pitches send your smart link.'
          : 'Tap a song to pick it. Curators hear the version you pick. If you upload a new version later, pitches you already sent stay the same.'}
      </p>
    </SheetFrame>
  );
}

export const SONG_FILE_ACCEPT =
  'audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/flac,audio/x-flac,audio/mp4,audio/x-m4a,.mp3,.wav,.flac,.m4a';

export const STAGE_LINE: Record<SongUploadStage, string> = {
  compressing: 'Making it lighter',
  uploading: 'Uploading',
  saving: 'Saving',
};

/**
 * "Upload your song". `createSong` runs first when the song does not exist yet
 * (a new name), so a failed upload never leaves a half-made song behind it: the
 * song is made, then the file joins it, and Try again reuses the same song.
 */
export function SongUploadSheet({
  initialTitle,
  titleEditable,
  songId: existingSongId,
  createSong,
  onUploaded,
  onClose,
}: {
  initialTitle: string;
  titleEditable: boolean;
  songId: string | null;
  createSong: (title: string) => Promise<{ songId: string } | { error: string }>;
  onUploaded: (songId: string, file: SongFileSummary) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initialTitle.slice(0, MAX_SONG_TITLE));
  const [file, setFile] = useState<File | null>(null);
  const [songId, setSongId] = useState<string | null>(existingSongId);
  const [stage, setStage] = useState<SongUploadStage | null>(null);
  const [fraction, setFraction] = useState(0);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = stage !== null;

  const choose = (next: File | null | undefined) => {
    if (!next) return;
    setFile(next);
    setError('');
  };

  const start = async () => {
    if (!file || busy) return;
    const name = title.replace(/\s+/g, ' ').trim();
    if (!name) {
      setError('Give the song a name.');
      return;
    }
    setError('');
    let id = songId;
    if (!id) {
      setStage('saving');
      const made = await createSong(name);
      if ('error' in made) {
        setStage(null);
        setError(made.error);
        return;
      }
      id = made.songId;
      setSongId(id);
    }
    const token = await songAuthToken();
    if (!token) {
      setStage(null);
      setError('Sign in again to upload.');
      return;
    }
    const outcome = await uploadSongFile({
      songId: id,
      token,
      file,
      onStage: (next, value) => {
        setStage(next);
        setFraction(value ?? 0);
      },
    });
    setStage(null);
    if (!outcome.ok) {
      setError(outcome.error);
      return;
    }
    onUploaded(id, outcome.file);
  };

  const lossless = file ? /\.(wav|wave|flac)$/i.test(file.name) || /wav|flac/i.test(file.type) : false;

  return (
    <SheetFrame label="Upload your song" sub={`It joins ${initialTitle || 'this drop'}, so you upload it once.`} onClose={busy ? () => undefined : onClose}>
      {titleEditable ? (
        <label className="mt-4 block">
          <span className="block text-[13px] text-content-secondary">Song name</span>
          <input
            value={title}
            maxLength={MAX_SONG_TITLE}
            onChange={(event) => setTitle(event.target.value)}
            disabled={busy || Boolean(songId)}
            className="mt-1.5 h-11 w-full rounded-lg border border-stroke-control bg-bg-base/50 px-3 text-base text-content-primary focus:outline-none focus:ring-1 focus:ring-brand sm:text-[15px]"
          />
        </label>
      ) : null}

      <input
        ref={inputRef}
        type="file"
        accept={SONG_FILE_ACCEPT}
        className="hidden"
        onChange={(event) => choose(event.target.files?.[0])}
      />

      {file ? (
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-stroke-default px-3 py-3">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] text-content-primary">{file.name}</span>
            <span className="block font-mono text-[12px] text-content-secondary">
              {fileSizeLabel(file.size)}
              {lossless ? ' · WAV' : ''}
            </span>
          </span>
          {!busy ? (
            <button type="button" onClick={() => inputRef.current?.click()} className="motion-focus min-h-11 px-1 text-[13px] font-semibold text-brand">
              Change
            </button>
          ) : null}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            choose(event.dataTransfer.files?.[0]);
          }}
          className={`motion-focus mt-4 flex w-full flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-7 text-center ${
            dragging ? 'border-brand bg-brand/[0.06]' : 'border-content-primary/25'
          }`}
        >
          <span className="grid h-11 w-11 place-items-center rounded-full bg-brand/10 text-brand">
            <Upload className="h-5 w-5" />
          </span>
          <span className="text-[15px] font-semibold text-content-primary">
            <span className="lg:hidden">Choose the song file</span>
            <span className="hidden lg:inline">Drop the file here, or choose one</span>
          </span>
          <span className="text-[12.5px] text-content-secondary">MP3 or WAV. A WAV becomes a light MP3 before it leaves your device.</span>
        </button>
      )}

      {busy ? (
        <div className="mt-4" role="status">
          <div className="mb-1.5 flex justify-between text-[13px] text-content-primary">
            <span>{STAGE_LINE[stage]}</span>
            {stage === 'compressing' ? <span className="font-mono text-content-secondary">{Math.round(fraction * 100)}%</span> : null}
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-brand/15">
            <div
              className={`h-full bg-brand ${stage === 'compressing' ? '' : 'w-1/3 animate-pulse'}`}
              style={stage === 'compressing' ? { width: `${Math.round(fraction * 100)}%` } : undefined}
            />
          </div>
          {stage === 'compressing' ? (
            <p className="mt-2 text-[12.5px] leading-relaxed text-content-secondary">
              It becomes a light MP3 so it uploads fast on data. Your WAV stays on your device.
            </p>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <div role="alert" className="mt-4 rounded-xl border border-status-error/40 bg-status-error/[0.08] px-3.5 py-3">
          <p className="text-[14px] font-medium text-content-primary">{error}</p>
          {file ? <p className="text-[13px] text-content-secondary">Try again keeps the file you picked.</p> : null}
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => void start()}
        disabled={!file || busy}
        className="motion-press mt-5 inline-flex h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-brand text-[16px] font-semibold text-content-inverse transition-colors hover:bg-brand-hover disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : error ? <RefreshCw className="h-4 w-4" aria-hidden="true" /> : null}
        {busy ? 'Uploading…' : error ? 'Try again' : 'Upload'}
      </button>
    </SheetFrame>
  );
}
