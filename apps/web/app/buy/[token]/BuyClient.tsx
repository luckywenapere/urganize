'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Pause, Play } from '@/components/icons';
import type { BuyCover, BuyPage } from '@/lib/song-sales-server';
import { SONG_PREVIEW_SECONDS, formatNaira, previewTimeLabel, priceBreakdown } from '@/lib/song-sales';

// Direct to fan (#1544), redesigned in #1620 (mock docs/mocks/buy-page): the
// page feels like the artist's own release. The cover art leads and fills the
// background, play sits on the cover's corner, and buying is one quiet step
// at the bottom. Always dark, like a music app, so the art carries the colour.
// After Paystack sends the fan back here with ?reference=..., the same cover
// stays and the step becomes the download.

const primary =
  'motion-press flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-black transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60';

// White glass with a bowl edge, on dark (the app's glass, #1610).
const glass =
  'flex flex-col gap-3 rounded-2xl border border-white/20 bg-white/10 p-4 shadow-[inset_0_3px_8px_-2px_rgba(0,0,0,0.35),inset_0_-1px_0_rgba(255,255,255,0.14),0_8px_24px_rgba(0,0,0,0.25)] backdrop-blur-xl';

type After =
  | { state: 'none' }
  | { state: 'checking' }
  | { state: 'paid'; email: string; downloadUrl: string }
  | { state: 'failed' };

/** The cover, blurred, fills the page; a flat colour when there is no picture. */
function Backdrop({ cover }: { cover: BuyCover | null }) {
  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden bg-[#0e0e10]">
      {cover?.url ? (
        <div
          className="absolute -inset-16 scale-110 bg-cover bg-center blur-[48px] saturate-[1.2]"
          style={{ backgroundImage: `url("${cover.url}")` }}
        />
      ) : cover ? (
        <div className="absolute inset-0" style={{ backgroundColor: cover.color }} />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-black/45 to-black/75" />
    </div>
  );
}

const coverShadow = 'shadow-[0_24px_48px_-12px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.06)]';

/** The art as a square. With no picture, the title set large on the project's colour. */
function Cover({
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
function usePreview(src: string | null) {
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

function PlayButton({ playing, title, onClick }: { playing: boolean; title: string; onClick: () => void }) {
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

function Heading({ title, line }: { title: string; line: string }) {
  return (
    <div className="text-center lg:text-left">
      <h1 className="break-words text-[28px] font-bold leading-tight tracking-tight text-white lg:text-[40px] lg:leading-[1.05]">
        {title}
      </h1>
      {line ? <p className="mt-1 text-[15px] text-white/70 lg:mt-2 lg:text-[20px]">{line}</p> : null}
    </div>
  );
}

const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="text-center text-[13px] text-white/60">{children}</p>
);

function SoldWith() {
  return (
    <p className="flex items-center justify-center gap-2 text-[11px] text-white/60 lg:justify-start">
      Sold with
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/urganize-logo.png" alt="Urganize" className="h-[14px] w-auto opacity-90" />
    </p>
  );
}

export function BuyClient({ token, page }: { token: string; page: BuyPage }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [after, setAfter] = useState<After>({ state: 'none' });
  const preview = usePreview(page.state === 'on' ? `/api/buy/${encodeURIComponent(token)}/preview` : null);

  // Back from Paystack: ask whether the payment cleared. The webhook may be a
  // moment behind, so a pending answer is asked again a few times.
  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get('reference');
    if (!reference) return;
    let cancelled = false;
    setAfter({ state: 'checking' });
    const ask = async (attempt: number) => {
      try {
        const response = await fetch(`/api/buy/${encodeURIComponent(token)}/settle`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reference }),
        });
        const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
        if (cancelled) return;
        if (body.state === 'paid') {
          setAfter({ state: 'paid', email: String(body.email || ''), downloadUrl: String(body.downloadUrl || '') });
          return;
        }
        if (body.state === 'pending' && attempt < 6) {
          window.setTimeout(() => void ask(attempt + 1), 1500 * (attempt + 1));
          return;
        }
        setAfter({ state: 'failed' });
      } catch {
        if (!cancelled && attempt < 6) window.setTimeout(() => void ask(attempt + 1), 1500 * (attempt + 1));
        else if (!cancelled) setAfter({ state: 'failed' });
      }
    };
    void ask(0);
    return () => {
      cancelled = true;
    };
  }, [token]);

  const buy = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/buy/${encodeURIComponent(token)}/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (!response.ok || typeof body.authorizationUrl !== 'string') {
        setError(String(body.error || 'Could not open the payment page. Try again.'));
        setBusy(false);
        return;
      }
      window.location.href = body.authorizationUrl;
    } catch {
      setError('Could not reach us. Check your connection and try again.');
      setBusy(false);
    }
  };

  // A link that never worked: no art to show, so a plain dark page.
  if (page.state === 'missing') {
    return (
      <main className="relative isolate mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-8 px-6 py-10 text-white">
        <Backdrop cover={null} />
        <Heading title="This link does not work" line="The song may have been taken down, or the link was copied wrong." />
        <SoldWith />
      </main>
    );
  }

  const { title, artistName, cover } = page;
  let heading: { title: string; line: string } = { title, line: artistName };
  let step: React.ReactNode = null;
  let showPlay = false;

  if (after.state === 'checking') {
    heading = { title: 'Checking your payment', line: 'This takes a few seconds.' };
    step = (
      <div className="flex justify-center py-2">
        <Loader2 className="h-5 w-5 animate-spin text-white/70" aria-hidden />
      </div>
    );
  } else if (after.state === 'paid') {
    heading = { title: "It's yours", line: artistName ? `${title} by ${artistName}` : title };
    step = (
      <div className={glass}>
        <a href={after.downloadUrl} className={primary}>
          <Download className="h-4 w-4" aria-hidden />
          Download MP3
        </a>
        <Note>{after.email ? `Also emailed to ${after.email}` : 'Also sent to your email'}</Note>
      </div>
    );
  } else if (after.state === 'failed') {
    heading = { title: "Payment didn't go through", line: 'Try again, or use another card.' };
    step = (
      <div className={glass}>
        <button
          type="button"
          className={primary}
          onClick={() => {
            window.history.replaceState(null, '', window.location.pathname);
            setAfter({ state: 'none' });
          }}
        >
          Try again
        </button>
        <Note>You were not charged</Note>
      </div>
    );
  } else if (page.state === 'off') {
    heading = { title, line: artistName ? `${artistName} stopped selling it here.` : 'Not on sale here right now.' };
  } else {
    showPlay = true;
    step = (
      <form className={glass} onSubmit={buy}>
        <label className="sr-only" htmlFor="buy-email">
          Your email
        </label>
        <input
          id="buy-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Your email, for the download"
          className="h-12 w-full rounded-full border border-white/40 bg-white/10 px-5 text-[15px] text-white placeholder:text-white/60 focus:border-white focus:outline-none"
          disabled={busy}
        />
        {error ? (
          <p role="alert" className="text-center text-[13px] text-[#ffb4ab]">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className={primary}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
          Buy for {formatNaira(page.totalKobo)}
        </button>
        <Note>{priceBreakdown(page.priceKobo, page.feeKobo, artistName)}</Note>
      </form>
    );
  }

  return (
    <main className="relative isolate mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pb-6 pt-10 text-white lg:grid lg:max-w-[960px] lg:grid-cols-[400px_360px] lg:items-center lg:justify-center lg:gap-16 lg:py-16">
      <Backdrop cover={cover} />
      {preview.element}
      <Cover cover={cover} title={title} artistName={artistName}>
        {showPlay ? <PlayButton playing={preview.playing} title={title} onClick={preview.toggle} /> : null}
      </Cover>
      <div className="mt-10 flex flex-1 flex-col gap-8 lg:mt-0 lg:flex-none">
        <div className="flex flex-col gap-5">
          <Heading title={heading.title} line={heading.line} />
          {showPlay && preview.started ? (
            <div className="flex items-center gap-3">
              <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-white"
                  style={{ width: `${Math.min(100, (preview.seconds / SONG_PREVIEW_SECONDS) * 100)}%` }}
                />
              </div>
              <span className="text-[11px] tabular-nums text-white/60">{previewTimeLabel(preview.seconds)}</span>
            </div>
          ) : null}
        </div>
        <div className="mt-auto flex flex-col gap-4 lg:mt-0">
          {step}
          <SoldWith />
        </div>
      </div>
    </main>
  );
}
