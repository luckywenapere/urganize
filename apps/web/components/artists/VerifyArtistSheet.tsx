'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Mail } from '@/components/icons';
import { DialogPanel } from '@/components/shared/DialogPanel';
import { lockBodyScroll } from '@/lib/body-scroll-lock';
import { PROOF_EMAIL, PROVIDER_LABEL, VERIFICATION_PROVIDERS, type VerificationProvider } from '@/lib/artist-verification';
import { checkScreenshotFile, sendVerificationScreenshot } from '@/lib/artist-verification-client';
import { useArtistRosterStore } from '@/stores/useArtistRosterStore';

const DIALOG_Z = 'z-[220]';

const primaryButton =
  'motion-press inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-content-inverse transition-opacity duration-fast ease-standard hover:opacity-90 disabled:opacity-50';

// "After tapping Verify" (issue #1390, founder approved the mock): three short
// lines and a place to add the screenshot. The artist or the manager can send it.
export function VerifyArtistSheet({
  artistId,
  artistName,
  onClose,
  onSent,
}: {
  artistId: string;
  artistName: string;
  onClose: () => void;
  onSent?: () => void;
}) {
  const loadRoster = useArtistRosterStore((state) => state.load);
  const [provider, setProvider] = useState<VerificationProvider>('spotify');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => lockBodyScroll(), []);

  const choose = (next: File | null) => {
    setError('');
    if (!next) return setFile(null);
    const problem = checkScreenshotFile(next);
    if (problem) {
      setFile(null);
      setError(problem);
      return;
    }
    setFile(next);
  };

  const send = async () => {
    if (!file || sending) return;
    setSending(true);
    setError('');
    try {
      await sendVerificationScreenshot(artistId, file, provider);
      setSent(true);
      onSent?.();
      void loadRoster({ force: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send the screenshot. Try again.');
    } finally {
      setSending(false);
    }
  };

  return createPortal(
    <div
      className={`fixed inset-x-0 top-0 ${DIALOG_Z} flex h-[100dvh] items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:px-4 sm:py-8`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <DialogPanel
        label={`Verify ${artistName}`}
        onClose={onClose}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-stroke-default bg-bg-elevated p-6 pb-8 shadow-xl sm:rounded-2xl sm:p-8"
      >
        {sent ? (
          <>
            <h2 className="font-display text-2xl text-content-primary">We got it</h2>
            <p className="mt-3 text-sm leading-6 text-content-secondary">
              We are checking the screenshot for {artistName}. You will get an email when we have looked.
            </p>
            <div className="mt-6">
              <button type="button" onClick={onClose} className={primaryButton}>
                Done
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="font-display text-2xl text-content-primary">Verify {artistName}</h2>
            <p className="mt-1.5 text-[15px] leading-6 text-content-secondary">
              Show us you are the artist, or that you manage them.
            </p>
            <h3 className="mt-5 text-[15px] font-semibold text-content-primary">Send a screenshot</h3>
            <p className="mt-1 text-sm leading-6 text-content-secondary">
              From Spotify for Artists or Apple Music for Artists, with the name {artistName} at the top.
            </p>

            <div role="radiogroup" aria-label="Where the screenshot is from" className="mt-3 flex flex-wrap gap-2">
              {VERIFICATION_PROVIDERS.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={provider === id}
                  onClick={() => setProvider(id)}
                  className={`motion-press min-h-10 rounded-full border px-4 text-sm font-medium transition-colors ${
                    provider === id
                      ? 'border-brand bg-brand/10 text-brand'
                      : 'border-stroke-default text-content-secondary hover:border-stroke-strong'
                  }`}
                >
                  {PROVIDER_LABEL[id]}
                </button>
              ))}
            </div>

            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(event) => choose(event.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-3 flex min-h-24 w-full items-center justify-center rounded-2xl border border-dashed border-stroke-strong px-4 text-center text-sm text-content-secondary transition-colors hover:border-brand"
            >
              {file ? file.name : 'Choose a screenshot'}
            </button>

            {error ? (
              <p role="alert" className="mt-3 text-sm text-status-error">
                {error}
              </p>
            ) : null}

            <div className="mt-6 flex items-center gap-3">
              <button type="button" onClick={() => void send()} disabled={!file || sending} className={primaryButton}>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                {sending ? 'Sending' : 'Send'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="text-sm font-medium text-content-secondary hover:text-content-primary"
              >
                Not now
              </button>
            </div>

            <div className="mt-6 border-t border-stroke-default pt-5">
              <h3 className="text-[15px] font-semibold text-content-primary">No screenshot? Email us</h3>
              <p className="mt-1 text-sm leading-6 text-content-secondary">
                Write from the artist&apos;s own email, or attach your management agreement.
              </p>
              <a
                href={`mailto:${PROOF_EMAIL}?subject=${encodeURIComponent(`Verify ${artistName}`)}`}
                className="motion-press mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-stroke-strong px-5 text-sm font-semibold text-content-primary hover:bg-bg-hover"
              >
                <Mail className="h-4 w-4" aria-hidden />
                {PROOF_EMAIL}
              </a>
            </div>
          </>
        )}
      </DialogPanel>
    </div>,
    document.body
  );
}
