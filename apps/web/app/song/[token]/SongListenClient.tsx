'use client';

import Link from 'next/link';
import { SongPlayer } from '@/components/songs/SongPlayer';
import { songInitials } from '@/components/songs/SongTile';
import { formatDuration } from '@/lib/songs/rules';

export type ListenSongView = {
  title: string;
  artistName: string;
  versionNumber: number;
  durationSeconds: number | null;
};

export function SongListenClient({ token, song }: { token: string; song: ListenSongView | null }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 py-8">
      <img src="/images/urganize-logo.png" alt="Urganize" className="app-wordmark h-[18px] w-auto self-start" />
      {song ? (
        <>
          <section className="app-glass flex flex-col items-center gap-3 rounded-xl border border-stroke-default/60 bg-bg-surface/60 p-5 text-center">
            <span
              aria-hidden="true"
              className="grid h-44 w-44 place-items-center rounded-xl bg-amber-500/20 font-display text-[40px] text-amber-800 dark:text-amber-200"
            >
              {songInitials(song.title)}
            </span>
            <div>
              <h1 className="font-display text-[24px] leading-tight text-content-primary">{song.title}</h1>
              {song.artistName ? <p className="text-[14px] text-content-secondary">{song.artistName}</p> : null}
            </div>
            <SongPlayer src={`/api/song/${encodeURIComponent(token)}/stream`} title={song.title} durationSeconds={song.durationSeconds} big />
            <p className="font-mono text-[12px] text-content-secondary">
              Version {song.versionNumber}
              {formatDuration(song.durationSeconds) ? ` · ${formatDuration(song.durationSeconds)}` : ''} · not for download
            </p>
          </section>
          <Link
            href="/curator"
            className="motion-press grid h-12 place-items-center rounded-full bg-brand text-[15px] font-semibold text-content-inverse"
          >
            Reply in your inbox
          </Link>
        </>
      ) : (
        <section className="app-glass rounded-xl border border-stroke-default/60 bg-bg-surface/60 p-6 text-center">
          <h1 className="font-display text-[22px] text-content-primary">This song is no longer available</h1>
          <p className="mt-2 text-[15px] text-content-secondary">The team took it down or replaced the link.</p>
        </section>
      )}
    </main>
  );
}
