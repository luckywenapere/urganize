'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play } from '@/components/icons';
import { formatDuration } from '@/lib/songs/rules';

// Only one song plays at a time across the page.
let current: HTMLAudioElement | null = null;

/**
 * A play button for a song (#1501). `big` adds the progress line and times, for
 * the curator's page. Audio comes from /api/song/<token>/stream, a short signed
 * link fetched on play, so nothing is downloaded until someone presses play.
 */
export function SongPlayer({
  src,
  title,
  durationSeconds = null,
  big = false,
}: {
  src: string;
  title: string;
  durationSeconds?: number | null;
  big?: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(durationSeconds ?? 0);
  const [failed, setFailed] = useState(false);

  useEffect(
    () => () => {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        if (current === audio) current = null;
      }
    },
    []
  );

  const toggle = () => {
    let audio = audioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.preload = 'none';
      audio.src = src;
      audio.ontimeupdate = () => setTime(audio?.currentTime ?? 0);
      audio.onloadedmetadata = () => {
        if (audio && Number.isFinite(audio.duration)) setLength(audio.duration);
      };
      audio.onplaying = () => {
        setLoading(false);
        setPlaying(true);
      };
      audio.onpause = () => setPlaying(false);
      audio.onended = () => {
        setPlaying(false);
        setTime(0);
      };
      audio.onerror = () => {
        setLoading(false);
        setPlaying(false);
        setFailed(true);
      };
      audioRef.current = audio;
    }
    if (playing) {
      audio.pause();
      return;
    }
    if (current && current !== audio) current.pause();
    current = audio;
    setFailed(false);
    setLoading(true);
    void audio.play().catch(() => {
      setLoading(false);
      setFailed(true);
    });
  };

  const label = playing ? `Pause ${title}` : `Play ${title}`;
  const button = (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        toggle();
      }}
      aria-label={label}
      className={`motion-press grid shrink-0 place-items-center rounded-full bg-content-primary text-bg-base ${
        big ? 'h-12 w-12' : 'h-9 w-9'
      }`}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : playing ? (
        <Pause className={big ? 'h-5 w-5' : 'h-4 w-4'} />
      ) : (
        <Play className={`${big ? 'h-5 w-5' : 'h-4 w-4'} translate-x-[1px] fill-current`} />
      )}
    </button>
  );

  if (!big) {
    return (
      <span className="relative inline-flex">
        {button}
        {failed ? <span className="sr-only" role="status">Could not play that.</span> : null}
      </span>
    );
  }

  const pct = length > 0 ? Math.min(100, (time / length) * 100) : 0;
  return (
    <div className="flex w-full items-center gap-3">
      {button}
      <div className="flex-1">
        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-brand/15">
          <div className="h-full bg-brand" style={{ width: `${pct}%` }} />
          <input
            type="range"
            min={0}
            max={length || 0}
            step={1}
            value={Math.min(time, length || 0)}
            aria-label="Position"
            onChange={(event) => {
              const audio = audioRef.current;
              if (audio) audio.currentTime = Number(event.target.value);
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>
        <div className="mt-1 flex justify-between font-mono text-[11.5px] text-content-secondary">
          <span>{formatDuration(time) || '0:00'}</span>
          <span>{failed ? 'Could not play that' : formatDuration(length)}</span>
        </div>
      </div>
    </div>
  );
}
