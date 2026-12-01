'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Loader2, Mic, Pause, Play, RotateCcw, Square } from '@/components/icons';
import { pickRecordingMimeType } from '@/lib/urgans-voice';
import {
  CHIPS,
  MAX_FEEDBACK_VOICE_SECONDS,
  QUESTION_COPY,
  REACTION_COPY,
  earlyListenerNumber,
  formatClock,
  type FeedbackAudience,
  type FeedbackReactionKind,
} from '@/lib/feedback/rules';

export type ListenerTrack = {
  id: string;
  title: string;
  durationSeconds: number | null;
  bpm: number | null;
  musicKey: string | null;
  hookSeconds: number | null;
};

type Props = {
  token: string;
  kind: 'person' | 'group';
  audience: FeedbackAudience;
  recipientName: string | null;
  artistName: string;
  projectTitle: string;
  coverUrl: string | null;
  tracks: ListenerTrack[];
  earlyCount: number;
};

type TrackState = {
  chips: string[];
  wouldReplay: boolean | null;
  comment: string;
  marks: Array<{ kind: FeedbackReactionKind; at: number }>;
  voice: { url: string; seconds: number; at: number } | null;
  sent: boolean;
};

const CLIENT_KEY = 'urganize.listen.id';
const emptyState = (): TrackState => ({ chips: [], wouldReplay: null, comment: '', marks: [], voice: null, sent: false });

/** The browser's own random id: who this listener is, as far as anyone knows. */
function readClientId(): string {
  try {
    const existing = window.localStorage.getItem(CLIENT_KEY);
    if (existing && /^[A-Za-z0-9_-]{8,64}$/.test(existing)) return existing;
    const fresh = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');
    window.localStorage.setItem(CLIENT_KEY, fresh);
    return fresh;
  } catch {
    return Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');
  }
}

export function ListenerClient(props: Props) {
  const { token, kind, audience, recipientName, artistName, projectTitle, coverUrl, tracks } = props;
  const [index, setIndex] = useState(0);
  const track = tracks[index];
  const [states, setStates] = useState<Record<string, TrackState>>({});
  const state = states[track.id] ?? emptyState();
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState<number>(track.durationSeconds ?? 0);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [early, setEarly] = useState<number | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const clientIdRef = useRef<string>('');
  const playIdRef = useRef<string | null>(null);
  const furthestRef = useRef(0);
  const heardRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);

  const question = QUESTION_COPY[audience];
  const chips = CHIPS[audience];
  const firstName = recipientName ? recipientName.split(' ')[0] : null;
  const who = artistName || 'The artist';

  useEffect(() => {
    clientIdRef.current = readClientId();
    if (kind === 'group') {
      // The number a fan first saw stays theirs on a reload.
      const key = `urganize.listen.early.${token}`;
      try {
        const kept = Number(window.localStorage.getItem(key));
        const number = Number.isFinite(kept) && kept > 0 ? kept : earlyListenerNumber(props.earlyCount, false);
        window.localStorage.setItem(key, String(number));
        setEarly(number);
      } catch {
        setEarly(earlyListenerNumber(props.earlyCount, false));
      }
    }
  }, [kind, token, props.earlyCount]);

  const patch = useCallback(
    (trackId: string, change: Partial<TrackState>) =>
      setStates((all) => ({ ...all, [trackId]: { ...(all[trackId] ?? emptyState()), ...change } })),
    []
  );

  const flash = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((current) => (current === message ? null : current)), 1800);
  };

  const post = useCallback(
    async (path: string, body: Record<string, unknown>, keepalive = false) => {
      const response = await fetch(`/api/listen/${token}/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: clientIdRef.current, ...body }),
        keepalive,
      });
      const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'That did not save. Try again.');
      return data;
    },
    [token]
  );

  // ── How far they got: sent on play, every 10 seconds, on pause and on leaving.
  const report = useCallback(
    (finished = false, keepalive = false) => {
      if (!clientIdRef.current) return;
      const body = {
        trackId: track.id,
        playId: playIdRef.current,
        furthest: Math.floor(furthestRef.current),
        heard: Math.floor(heardRef.current),
        finished,
      };
      void post('play', body, keepalive)
        .then((data) => {
          if (typeof data.playId === 'string') playIdRef.current = data.playId;
        })
        .catch(() => undefined);
    },
    [post, track.id]
  );

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => report(), 10_000);
    return () => window.clearInterval(timer);
  }, [playing, report]);

  useEffect(() => {
    const leave = () => {
      if (playIdRef.current) report(false, true);
    };
    window.addEventListener('pagehide', leave);
    return () => window.removeEventListener('pagehide', leave);
  }, [report]);

  // A new track starts a new play.
  const goTo = (next: number) => {
    if (next === index) return;
    if (playIdRef.current) report();
    playIdRef.current = null;
    furthestRef.current = 0;
    heardRef.current = 0;
    lastTickRef.current = null;
    setTime(0);
    setPlaying(false);
    setDuration(tracks[next]?.durationSeconds ?? 0);
    setIndex(next);
  };

  // The lock screen and headphone buttons.
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: artistName,
        album: projectTitle,
        artwork: coverUrl ? [{ src: coverUrl, sizes: '512x512' }] : [],
      });
    } catch {
      // Older browsers without MediaMetadata: nothing to show, nothing broken.
    }
  }, [track.title, artistName, projectTitle, coverUrl]);

  const onTime = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const now = audio.currentTime;
    setTime(now);
    if (lastTickRef.current !== null && now > lastTickRef.current && now - lastTickRef.current < 2) {
      heardRef.current += now - lastTickRef.current;
    }
    lastTickRef.current = now;
    if (now > furthestRef.current) furthestRef.current = now;
  };

  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        await audio.play();
      } catch {
        setError('That did not start. Tap play again.');
      }
    } else {
      audio.pause();
    }
  };

  const seekBy = (delta: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min((audio.duration || duration) - 0.5, audio.currentTime + delta));
  };
  const seekTo = (seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, seconds);
    if (audio.paused) void audio.play().catch(() => undefined);
  };

  const react = async (reaction: FeedbackReactionKind) => {
    const at = Math.floor(audioRef.current?.currentTime ?? time);
    patch(track.id, { marks: [...state.marks, { kind: reaction, at }] });
    flash(`Saved at ${formatClock(at)}`);
    try {
      await post('react', { trackId: track.id, kind: reaction, at });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not save.');
    }
  };

  const toggleChip = (id: string) => {
    const next = state.chips.includes(id) ? state.chips.filter((chip) => chip !== id) : [...state.chips, id];
    patch(track.id, { chips: next });
    void post('respond', { trackId: track.id, chips: next }).catch(() => undefined);
  };

  const answer = (value: boolean) => {
    const next = state.wouldReplay === value ? null : value;
    patch(track.id, { wouldReplay: next });
    void post('respond', { trackId: track.id, wouldReplay: next }).catch(() => undefined);
  };

  const send = async () => {
    setSending(true);
    setError(null);
    try {
      await post('respond', { trackId: track.id, comment: state.comment, chips: state.chips, wouldReplay: state.wouldReplay, send: true });
      patch(track.id, { sent: true });
      audioRef.current?.pause();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not send. Try again.');
    } finally {
      setSending(false);
    }
  };

  const progress = duration > 0 ? Math.min(1, time / duration) : 0;
  const marks = state.marks;
  const nextTrack = tracks[index + 1] ?? null;

  if (state.sent) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-5 py-10 text-center">
        <span aria-hidden="true" className="text-5xl">🙏🏾</span>
        <h1 className="mt-3 font-display text-[26px] font-semibold text-content-primary">Sent to {who}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-content-secondary">
          Thanks for the honest ears. You can play it again as many times as you like.
        </p>
        <div className="mt-6 flex w-full flex-col gap-2">
          {nextTrack ? (
            <button type="button" onClick={() => goTo(index + 1)} className="motion-press h-12 rounded-full bg-brand text-[16px] font-semibold text-content-inverse">
              Next song: {nextTrack.title}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => patch(track.id, { sent: false })}
            className="motion-press h-12 rounded-full border border-stroke-control text-[16px] font-semibold text-content-primary"
          >
            Listen again
          </button>
        </div>
        <p className="mt-10 text-[13px] text-content-tertiary">
          Make music too?{' '}
          <a href="https://urganize.app" className="underline underline-offset-2">
            Get honest feedback on yours
          </a>
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-16 pt-5">
      <div className="flex items-center justify-between text-[13px] text-content-tertiary">
        <span className="font-semibold tracking-[-0.01em] text-content-primary">Urganize</span>
        <span>{firstName ? `For ${firstName}` : audience === 'fan' ? 'Early listen' : 'Shared privately'}</span>
      </div>

      {early ? (
        <p className="mt-4 rounded-xl bg-brand/10 px-3 py-2.5 text-center text-[14px] text-brand">
          You&rsquo;re one of the first <b>{early}</b> people to hear this
        </p>
      ) : null}

      <div className={audience === 'dj' ? 'mt-4 flex items-center gap-3' : 'mt-4'}>
        <div
          className={`overflow-hidden rounded-2xl bg-bg-surface ${audience === 'dj' ? 'h-24 w-24 shrink-0' : 'mx-auto aspect-square w-full max-w-[220px]'}`}
        >
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- a short signed link the image optimizer must not cache
            <img src={coverUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full w-full place-items-center bg-brand/10 font-display text-4xl font-semibold text-brand">
              {(track.title[0] || '?').toUpperCase()}
            </div>
          )}
        </div>
        <div className={audience === 'dj' ? 'min-w-0' : 'mt-4 text-center'}>
          <h1 className="font-display text-[24px] font-semibold leading-tight text-content-primary">{track.title}</h1>
          <p className="text-[14px] text-content-secondary">
            {who} · {audience === 'fan' ? 'coming soon' : 'not out yet'}
          </p>
        </div>
      </div>

      {kind === 'person' && firstName && audience !== 'dj' ? (
        <p className="mt-3 rounded-xl border border-stroke-default bg-bg-surface px-3 py-2.5 text-[13px] leading-relaxed text-content-secondary">
          <b className="text-content-primary">
            {who} sent this to you, {firstName}, for an honest take.
          </b>{' '}
          {who} will see your feedback is from you.
        </p>
      ) : null}

      {audience === 'dj' ? (
        <dl className="mt-4 grid grid-cols-4 gap-1.5 text-center">
          {[
            ['BPM', track.bpm ? String(track.bpm) : '–'],
            ['Key', track.musicKey || '–'],
            ['Length', track.durationSeconds ? formatClock(track.durationSeconds) : '–'],
            ['Hook at', track.hookSeconds !== null ? formatClock(track.hookSeconds) : '–'],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-stroke-default bg-bg-surface px-1 py-2">
              <dd className="text-[15px] font-semibold text-content-primary">{value}</dd>
              <dt className="text-[11px] text-content-tertiary">{label}</dt>
            </div>
          ))}
        </dl>
      ) : null}

      {/* The player. A stream, no download: the master stays with the team. */}
      <audio
        ref={audioRef}
        src={`/api/listen/${token}/stream/${track.id}`}
        preload="metadata"
        controlsList="nodownload"
        onContextMenu={(event) => event.preventDefault()}
        onLoadedMetadata={(event) => {
          const value = event.currentTarget.duration;
          if (Number.isFinite(value) && value > 0) setDuration(value);
        }}
        onTimeUpdate={onTime}
        onPlay={() => {
          setPlaying(true);
          setError(null);
          report();
        }}
        onPause={() => {
          setPlaying(false);
          report();
        }}
        onEnded={() => {
          setPlaying(false);
          furthestRef.current = duration;
          report(true);
        }}
      />

      <div className="mt-5">
        <div
          role="slider"
          tabIndex={0}
          aria-label="Position in the song"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(time)}
          aria-valuetext={formatClock(time)}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            seekTo(((event.clientX - rect.left) / rect.width) * duration);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight') seekBy(5);
            if (event.key === 'ArrowLeft') seekBy(-5);
          }}
          className="relative h-10 cursor-pointer touch-manipulation"
        >
          <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-stroke-strong" />
          <div className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-brand" style={{ width: `${progress * 100}%` }} />
          {duration > 0
            ? marks.map((mark, i) => (
                <span
                  key={`${mark.at}-${i}`}
                  aria-hidden="true"
                  className="absolute top-0 -translate-x-1/2 text-[12px]"
                  style={{ left: `${Math.min(100, (mark.at / duration) * 100)}%` }}
                >
                  {REACTION_COPY[mark.kind].emoji}
                </span>
              ))
            : null}
        </div>
        <div className="flex justify-between font-mono text-[12px] text-content-tertiary">
          <span>{formatClock(time)}</span>
          <span>{duration > 0 ? formatClock(duration) : '–:––'}</span>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-center gap-8">
        <button type="button" onClick={() => seekBy(-10)} className="motion-press flex h-11 items-center gap-1 px-2 text-[14px] text-content-secondary" aria-label="Back 10 seconds">
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> 10
        </button>
        <button
          type="button"
          onClick={() => void toggle()}
          aria-label={playing ? 'Pause' : 'Play'}
          className="motion-press grid h-16 w-16 place-items-center rounded-full bg-content-primary text-bg-base"
        >
          {playing ? <Pause className="h-7 w-7" aria-hidden="true" /> : <Play className="ml-1 h-7 w-7" aria-hidden="true" />}
        </button>
        {audience === 'dj' && track.hookSeconds !== null ? (
          <button type="button" onClick={() => seekTo(track.hookSeconds ?? 0)} className="motion-press h-11 px-2 text-[14px] font-semibold text-content-secondary">
            Hook
          </button>
        ) : (
          <button type="button" onClick={() => seekBy(10)} className="motion-press h-11 px-2 text-[14px] text-content-secondary" aria-label="Forward 10 seconds">
            10 ↻
          </button>
        )}
      </div>

      {/* Three taps, each saved at the second it happened. */}
      <div className="mt-5 grid grid-cols-3 gap-2.5">
        {(['fire', 'lost', 'again'] as const).map((reaction) => {
          const hit = marks.some((mark) => mark.kind === reaction);
          return (
            <button
              key={reaction}
              type="button"
              onClick={() => void react(reaction)}
              className={`motion-press touch-manipulation rounded-2xl border px-1.5 pb-2.5 pt-3 text-center ${
                hit ? 'border-brand bg-brand/10' : 'border-stroke-control bg-bg-surface'
              }`}
            >
              <span aria-hidden="true" className="block text-[26px] leading-none">
                {REACTION_COPY[reaction].emoji}
              </span>
              <span className="mt-1.5 block text-[13px] font-semibold text-content-primary">{REACTION_COPY[reaction].label}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-center text-[12px] text-content-tertiary">Tap any time. We save the second you tap.</p>

      <h2 className="mt-7 font-display text-[19px] font-semibold text-content-primary">{question.question}</h2>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {([true, false] as const).map((value) => (
          <button
            key={String(value)}
            type="button"
            aria-pressed={state.wouldReplay === value}
            onClick={() => answer(value)}
            className={`motion-press h-12 rounded-full border text-[16px] font-semibold ${
              state.wouldReplay === value ? 'border-brand bg-brand text-content-inverse' : 'border-stroke-control bg-bg-surface text-content-primary'
            }`}
          >
            {value ? question.yes : question.no}
          </button>
        ))}
      </div>

      <h3 className="mt-6 text-[13px] font-semibold text-content-secondary">
        {audience === 'dj' ? 'What would it need?' : audience === 'fan' ? 'How does it make you feel?' : 'What stood out? Pick any'}
      </h3>
      <div className="mt-2 flex flex-wrap gap-2">
        {chips.map((chip) => {
          const on = state.chips.includes(chip.id);
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggleChip(chip.id)}
              className={`motion-press flex h-10 items-center gap-1 rounded-full border px-3.5 text-[14px] ${
                on ? 'border-brand bg-brand/10 font-semibold text-brand' : 'border-stroke-control bg-bg-surface text-content-primary'
              }`}
            >
              {on ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
              {chip.label}
            </button>
          );
        })}
      </div>

      <VoiceNote
        token={token}
        trackId={track.id}
        clientId={() => clientIdRef.current}
        currentTime={() => Math.floor(audioRef.current?.currentTime ?? 0)}
        saved={state.voice}
        onSaved={(voice) => patch(track.id, { voice })}
        artistName={who}
      />

      <label htmlFor="listen-comment" className="mt-6 block text-[13px] font-semibold text-content-secondary">
        Anything to add in writing? (optional)
      </label>
      <textarea
        id="listen-comment"
        value={state.comment}
        maxLength={1000}
        onChange={(event) => patch(track.id, { comment: event.target.value })}
        rows={3}
        className="mt-2 w-full rounded-2xl border border-stroke-control bg-bg-surface px-3.5 py-3 text-[16px] text-content-primary placeholder:text-content-tertiary"
        placeholder="Say it like you would in a voice note"
      />

      {error ? (
        <p role="alert" className="mt-3 text-[14px] text-status-error">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => void send()}
        disabled={sending}
        className="motion-press mt-5 flex h-13 min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand text-[16px] font-semibold text-content-inverse disabled:opacity-60"
      >
        {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        Send to {who}
      </button>
      <p className="mt-3 text-center text-[12px] text-content-tertiary">
        {kind === 'group' ? `Anonymous. ${who} won't see who you are.` : `${who} will see this is from you.`}
      </p>

      {tracks.length > 1 ? (
        <nav aria-label="Songs" className="mt-8 border-t border-stroke-default pt-4">
          <p className="text-[13px] font-semibold text-content-secondary">{projectTitle}</p>
          <ol className="mt-2">
            {tracks.map((item, i) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-current={i === index ? 'true' : undefined}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left text-[15px] ${i === index ? 'bg-bg-surface font-semibold text-content-primary' : 'text-content-secondary'}`}
                >
                  <span className="w-5 text-right font-mono text-[12px] text-content-tertiary">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{item.title}</span>
                  {states[item.id]?.sent ? <Check className="h-4 w-4 text-brand" aria-label="Sent" /> : null}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}

      {toast ? (
        <div role="status" className="fixed bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-content-primary px-4 py-2 text-[13px] text-bg-base">
          {toast}
        </div>
      ) : null}
    </main>
  );
}

/**
 * A voice note: tap to start, tap to stop, 30 seconds at most. Kept, written
 * out for the artist by the AI, and pinned to where they were in the song.
 */
function VoiceNote(props: {
  token: string;
  trackId: string;
  clientId: () => string;
  currentTime: () => number;
  saved: { url: string; seconds: number; at: number } | null;
  onSaved: (voice: { url: string; seconds: number; at: number }) => void;
  artistName: string;
}) {
  const [phase, setPhase] = useState<'idle' | 'recording' | 'saving'>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedRef = useRef(0);
  const atRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  // Read after mount: the server cannot know, and guessing would not match.
  const [mime, setMime] = useState<string | null>(null);
  useEffect(() => {
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    setMime(pickRecordingMimeType((type) => MediaRecorder.isTypeSupported(type)));
  }, []);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
    },
    []
  );

  if (!mime) return null;

  const stop = () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  };

  const start = async () => {
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError('Allow the microphone to record a voice note.');
      return;
    }
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    recorderRef.current = recorder;
    chunksRef.current = [];
    atRef.current = props.currentTime();
    startedRef.current = Date.now();
    setElapsed(0);
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = async () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      stream.getTracks().forEach((t) => t.stop());
      const seconds = Math.max(1, Math.min(MAX_FEEDBACK_VOICE_SECONDS, Math.round((Date.now() - startedRef.current) / 1000)));
      const blob = new Blob(chunksRef.current, { type: mime });
      if (blob.size === 0) {
        setPhase('idle');
        return;
      }
      setPhase('saving');
      const form = new FormData();
      form.append('file', new File([blob], 'voice', { type: mime.split(';')[0] }));
      form.append('clientId', props.clientId());
      form.append('trackId', props.trackId);
      form.append('seconds', String(seconds));
      form.append('at', String(atRef.current));
      try {
        const response = await fetch(`/api/listen/${props.token}/voice`, { method: 'POST', body: form });
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) throw new Error(data.error || 'The voice note did not save.');
        props.onSaved({ url: URL.createObjectURL(blob), seconds, at: atRef.current });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'The voice note did not save.');
      } finally {
        setPhase('idle');
      }
    };
    recorder.start(250);
    setPhase('recording');
    timerRef.current = window.setInterval(() => {
      const s = Math.floor((Date.now() - startedRef.current) / 1000);
      setElapsed(s);
      if (s >= MAX_FEEDBACK_VOICE_SECONDS) stop();
    }, 250);
  };

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={() => (phase === 'recording' ? stop() : void start())}
        disabled={phase === 'saving'}
        aria-pressed={phase === 'recording'}
        className={`motion-press flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left ${
          phase === 'recording' ? 'border-status-error bg-status-error/10' : 'border-stroke-control bg-bg-surface'
        }`}
      >
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${phase === 'recording' ? 'bg-status-error' : 'bg-brand'} text-content-inverse`}>
          {phase === 'saving' ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : phase === 'recording' ? (
            <Square className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Mic className="h-[18px] w-[18px]" aria-hidden="true" />
          )}
        </span>
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold text-content-primary">
            {phase === 'recording'
              ? `Recording ${formatClock(elapsed)}. Tap to stop`
              : phase === 'saving'
                ? 'Saving your voice note'
                : props.saved
                  ? 'Record it again'
                  : 'Record a voice note'}
          </span>
          <span className="block text-[12px] text-content-tertiary">
            Up to 30 seconds. {props.artistName} reads it written out too.
          </span>
        </span>
      </button>
      {props.saved && phase === 'idle' ? (
        <div className="mt-2 flex items-center gap-2 text-[13px] text-content-secondary">
          <Check className="h-4 w-4 text-brand" aria-hidden="true" />
          Voice note saved ({formatClock(props.saved.seconds)}, at {formatClock(props.saved.at)})
          <audio src={props.saved.url} controls className="ml-auto h-8 max-w-[150px]" />
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-[13px] text-status-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
