'use client';

// The fan-facing pieces shared by the buy page (#1620) and the release page
// (#1626), so the two always look like the same artist's release: the blurred
// cover behind everything, the square cover with play on its corner, the white
// button and the white glass panel. Always dark, so the art carries the colour.

import { useRef, useState } from 'react';
import { Pause, Play } from '@/components/icons';
import type { BuyCover } from '@/lib/song-sales-server';
import { SONG_PREVIEW_SECONDS } from '@/lib/song-sales';

export const primary =
  'motion-press flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-black transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60';

// White glass with a bowl edge, on dark (the app's glass, #1610).
export const glass =
  'flex flex-col gap-3 rounded-2xl border border-white/20 bg-white/10 p-4 shadow-[inset_0_3px_8px_-2px_rgba(0,0,0,0.35),inset_0_-1px_0_rgba(255,255,255,0.14),0_8px_24px_rgba(0,0,0,0.25)] backdrop-blur-xl';

/** Full page width and height, scrolling with the page. Never `fixed`: iPhone
 *  Safari cuts a pinned layer off below the status bar (lib/cover-tint.ts). */
const backdropFrame = 'absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden';

/** The cover, blurred, fills the page; a flat colour when there is no picture.
 *  Both ends fade into the page colour (FanGround), so no edge shows where the
 *  phone's status bar and Safari's bottom bar begin. */
export function Backdrop({ cover }: { cover: BuyCover | null }) {
  return (
    <div aria-hidden className={backdropFrame}>
      {cover?.url ? (
        <div
          className="absolute -inset-16 scale-110 bg-cover bg-center blur-[48px] saturate-[1.2]"
          style={{ backgroundImage: `url("${cover.url}")` }}
        />
      ) : cover ? (
        <div className="absolute inset-0" style={{ backgroundColor: cover.color }} />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-black/45 to-black/75" />
      <div className="absolute inset-x-0 top-0 h-40 bg-[linear-gradient(var(--fan-tint),transparent)]" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-[linear-gradient(transparent,var(--fan-tint))]" />
    </div>
  );
}

export const coverShadow = 'shadow-[0_24px_48px_-12px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.06)]';

/** The art as a square. With no picture, the title set large on the project's colour. */
export function Cover({
  cover,
  title,
  artistName,
  children,
}: {
  cover: BuyCover;
  title: string;
  artistName: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[280px] shrink-0 lg:max-w-[400px]">
      {cover.url ? (
        // A signed link that expires, so a plain img, never next/image.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cover.url} alt={`Cover of ${title}`} className={`h-full w-full rounded-xl object-cover ${coverShadow}`} />
      ) : (
        <div
          className={`flex h-full w-full flex-col justify-end rounded-xl p-6 ${coverShadow}`}
          style={{ backgroundColor: cover.color }}
        >
          <p className="break-words text-[28px] font-bold leading-[1.05] tracking-tight text-white">{title}</p>
          {artistName ? <p className="mt-2 text-[13px] text-white/70">{artistName}</p> : null}
        </div>
      )}
      {children}
    </div>
  );
}

/** Plays the first 30 seconds, then stops. A taste, not protection. */
export function usePreview(src: string | null) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (playing) {
      el.pause();
      return;
    }
    if (el.currentTime >= SONG_PREVIEW_SECONDS) el.currentTime = 0;
    setStarted(true);
    void el.play().catch(() => setPlaying(false));
  };
  const element = src ? (
    <audio
      ref={audio}
      src={src}
      preload="none"
      onPlay={() => setPlaying(true)}
      onPause={() => setPlaying(false)}
      onEnded={() => setPlaying(false)}
      onTimeUpdate={(event) => {
        const at = event.currentTarget.currentTime;
        setSeconds(at);
        if (at >= SONG_PREVIEW_SECONDS) {
          event.currentTarget.pause();
          event.currentTarget.currentTime = 0;
          setSeconds(0);
        }
      }}
    />
  ) : null;
  return { element, playing, seconds, started, toggle };
}

export function PlayButton({ playing, title, onClick }: { playing: boolean; title: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={playing ? `Pause ${title}` : `Play 30 seconds of ${title}`}
      className="motion-press absolute -bottom-5 right-5 grid h-14 w-14 place-items-center rounded-full bg-white text-black shadow-[0_8px_20px_rgba(0,0,0,0.4)]"
    >
      {playing ? (
        <Pause className="h-5 w-5 fill-black" aria-hidden />
      ) : (
        <Play className="h-5 w-5 translate-x-[2px] fill-black" aria-hidden />
      )}
    </button>
  );
}

export function Heading({ title, line }: { title: string; line: string }) {
  return (
    <div className="text-center lg:text-left">
      <h1 className="break-words text-[28px] font-bold leading-tight tracking-tight text-white lg:text-[40px] lg:leading-[1.05]">
        {title}
      </h1>
      {line ? <p className="mt-1 text-[15px] text-white/70 lg:mt-2 lg:text-[20px]">{line}</p> : null}
    </div>
  );
}

export const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="text-center text-[13px] text-white/60">{children}</p>
);

export function FanFooter({ label = 'Sold with' }: { label?: string }) {
  return (
    <p className="flex items-center justify-center gap-2 text-[11px] text-white/60 lg:justify-start">
      {label}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/urganize-logo.png" alt="Urganize" className="h-[14px] w-auto opacity-90" />
    </p>
  );
}
