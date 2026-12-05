'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Pause, Play } from '@/components/icons';
import { songInitials } from '@/components/songs/SongTile';
import type { BuyPage } from '@/lib/song-sales-server';
import { SONG_PREVIEW_SECONDS, formatNaira, priceBreakdown } from '@/lib/song-sales';

// Direct to fan (#1544, mock screens 5 to 9). Four things on the card: the
// song, one email box, one button, and the price line under it. After Paystack
// sends the fan back here with ?reference=..., the card becomes the download.

const card = 'app-glass flex flex-col gap-6 rounded-xl border border-stroke-default/60 bg-bg-surface/60 p-5';
const primary =
  'motion-press flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-content-primary px-5 text-[15px] font-semibold text-content-inverse transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50';

type After =
  | { state: 'none' }
  | { state: 'checking' }
  | { state: 'paid'; email: string; downloadUrl: string }
  | { state: 'failed' };

function Message({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <section className={card}>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-[20px] leading-tight text-content-primary">{title}</h1>
        <p className="text-[15px] leading-relaxed text-content-secondary">{body}</p>
      </div>
      {children}
    </section>
  );
}

/** Plays the first 30 seconds, then stops. A taste, not protection. */
function Preview({ src, title }: { src: string; title: string }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (playing) {
      el.pause();
      return;
    }
    if (el.currentTime >= SONG_PREVIEW_SECONDS) el.currentTime = 0;
    void el.play().catch(() => setPlaying(false));
  };
  return (
    <>
      <audio
        ref={audio}
        src={src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(event) => {
          if (event.currentTarget.currentTime >= SONG_PREVIEW_SECONDS) {
            event.currentTarget.pause();
            event.currentTarget.currentTime = 0;
          }
        }}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? `Pause ${title}` : `Play 30 seconds of ${title}`}
        className="motion-press grid h-11 w-11 shrink-0 place-items-center rounded-full bg-content-primary/10 text-content-primary hover:bg-content-primary/15"
      >
        {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4 translate-x-px" aria-hidden />}
      </button>
    </>
  );
}

export function BuyClient({ token, page }: { token: string; page: BuyPage }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [after, setAfter] = useState<After>({ state: 'none' });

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

  let content: React.ReactNode;
  if (page.state === 'missing') {
    content = <Message title="This link does not work" body="The song may have been taken down, or the link was copied wrong." />;
  } else if (after.state === 'checking') {
    content = (
      <Message title="Checking your payment" body="This takes a few seconds.">
        <Loader2 className="h-5 w-5 animate-spin text-content-secondary" aria-hidden />
      </Message>
    );
  } else if (after.state === 'paid') {
    content = (
      <Message
        title={`${page.title} is yours`}
        body={after.email ? `We also sent the download to ${after.email}, so you can get it again later.` : 'We also emailed you the download, so you can get it again later.'}
      >
        <a href={after.downloadUrl} className={primary}>
          <Download className="h-4 w-4" aria-hidden />
          Download MP3
        </a>
      </Message>
    );
  } else if (after.state === 'failed') {
    content = (
      <Message title="The payment didn't go through" body="You were not charged. Try again or use another card.">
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
      </Message>
    );
  } else if (page.state === 'off') {
    content = (
      <Message
        title="Not on sale right now"
        body={page.artistName ? `${page.artistName} stopped selling ${page.title} here.` : `${page.title} is not on sale here right now.`}
      />
    );
  } else {
    content = (
      <form className={card} onSubmit={buy}>
        <div className="flex items-center gap-4">
          <span
            aria-hidden="true"
            className="grid h-16 w-16 shrink-0 place-items-center rounded-lg bg-content-primary/[0.06] font-display text-[20px] text-content-primary"
          >
            {songInitials(page.title)}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[20px] leading-tight text-content-primary">{page.title}</h1>
            {page.artistName ? <p className="truncate text-[15px] text-content-secondary">{page.artistName}</p> : null}
          </div>
          <Preview src={`/api/buy/${encodeURIComponent(token)}/preview`} title={page.title} />
        </div>
        <label className="flex flex-col gap-2">
          <span className="text-[15px] font-medium text-content-primary">Your email</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="So we can send you the song"
            className="min-h-11 w-full rounded-lg border border-stroke-control bg-bg-surface px-3 text-[15px] text-content-primary placeholder:text-content-tertiary focus:border-content-primary focus:outline-none"
            disabled={busy}
          />
        </label>
        <div className="flex flex-col gap-2">
          {error ? (
            <p role="alert" className="text-sm text-status-error">
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={busy} className={primary}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            Buy for {formatNaira(page.totalKobo)}
          </button>
          <p className="text-center text-[13px] text-content-secondary">
            {priceBreakdown(page.priceKobo, page.feeKobo, page.artistName)}
          </p>
        </div>
      </form>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 py-8">
      {content}
      <p className="mt-auto flex items-center justify-center gap-2 text-[13px] text-content-secondary">
        Sold with
        <img src="/images/urganize-logo.png" alt="Urganize" className="app-wordmark h-[14px] w-auto" />
      </p>
    </main>
  );
}
