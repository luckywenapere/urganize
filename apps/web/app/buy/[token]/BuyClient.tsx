'use client';

import { useEffect, useState } from 'react';
import { Download, Loader2 } from '@/components/icons';
import { Backdrop, Cover, FanFooter, Heading, Note, PlayButton, glass, primary, usePreview } from '@/components/fans/FanPage';
import type { BuyPage } from '@/lib/song-sales-server';
import { SONG_PREVIEW_SECONDS, formatNaira, previewTimeLabel, priceBreakdown } from '@/lib/song-sales';

// Direct to fan (#1544), redesigned in #1620 (mock docs/mocks/buy-page): the
// page feels like the artist's own release. The cover art leads and fills the
// background, play sits on the cover's corner, and buying is one quiet step
// at the bottom. Always dark, like a music app, so the art carries the colour.
// After Paystack sends the fan back here with ?reference=..., the same cover
// stays and the step becomes the download.

type After =
  | { state: 'none' }
  | { state: 'checking' }
  | { state: 'paid'; email: string; downloadUrl: string }
  | { state: 'failed' };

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
        <FanFooter />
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
          <FanFooter />
        </div>
      </div>
    </main>
  );
}
