'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Logo } from '@urganize/ui/Logo';
import { ArrowLeft, Loader2 } from '@/components/icons';
import { fieldClass, primaryButtonClass } from '@/components/auth/auth-form-classes';
import { supabase } from '@/lib/supabase/client';

// #1550 (mock docs/mocks/slow-screens): the sign-in page's layout, so going
// from "Forgot password?" to here feels like the same page. A heading, one
// sentence, one field, one button, and nothing fades in: on weak data the
// form is the first thing on screen, not something that arrives later.

const SEND_FAILED = 'We could not send the link. Check your connection and try again.';
const SEND_TOO_SOON = 'We just sent you a link. Wait a minute before asking for another.';

/** Supabase refuses a second reset email within about a minute (HTTP 429). */
function isRateLimited(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  const message = error instanceof Error ? error.message : '';
  return status === 429 || /seconds|rate limit/i.test(message);
}

function BackToSignIn() {
  return (
    <Link
      href="/login"
      className="inline-flex h-11 items-center gap-1.5 text-sm font-medium text-content-secondary transition-colors hover:text-content-primary"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Back to sign in
    </Link>
  );
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSending) return;
    setError('');
    setIsSending(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/login/reset-password`,
      });
      if (resetError) throw resetError;
      setSentTo(email.trim());
    } catch (sendError) {
      setError(isRateLimited(sendError) ? SEND_TOO_SOON : SEND_FAILED);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <main className="auth-form-shell relative min-h-screen pb-[env(safe-area-inset-bottom,0px)]">
      <div className="urg-ground-sunburst lg:hidden" aria-hidden="true" />
      <div className="urg-above">
        <section className="lg:grid lg:min-h-screen lg:grid-cols-2">
          <div className="lg:flex lg:min-h-screen lg:flex-col lg:px-14 lg:pb-10 lg:pt-8">
            <header className="px-4 pt-5 lg:p-0">
              <Logo size="md" priority />
            </header>

            <div className="flex flex-col px-4 pt-12 lg:mx-auto lg:my-auto lg:w-full lg:max-w-[400px] lg:px-0 lg:py-12">
              <h1 className="text-balance font-display text-[28px] font-normal leading-10 tracking-[-0.012em] text-content-primary lg:text-[40px] lg:leading-[46px]">
                {sentTo ? 'Check your email' : 'Reset your password'}
              </h1>
              <p className="mt-2 text-body leading-[23px] text-content-secondary">
                {sentTo ? (
                  <>
                    We sent a link to <span className="font-semibold text-content-primary">{sentTo}</span>.
                  </>
                ) : (
                  'Type the email you sign in with. We will send you a link.'
                )}
              </p>

              {/* Until the app code runs, the form has no handler: a tap would send
                  the email as a plain GET, into the address bar. The sign-in
                  page's guard (#1388) blocks taps and this line says why. */}
              <p role="status" className="getting-ready mt-6 text-sm text-content-secondary">
                Getting ready. This takes a few seconds on a slow connection.
              </p>

              <div data-wait-hydrate className="mt-8 w-full rounded-2xl border border-stroke-default bg-bg-surface app-glass-until-lg p-5 shadow-[0_1px_2px_rgba(26,22,17,0.04),0_8px_24px_rgba(26,22,17,0.06)] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
                {sentTo ? (
                  <p className="text-body leading-relaxed text-content-secondary">
                    Did not get it after a minute? Check spam, or{' '}
                    <button
                      type="button"
                      onClick={() => setSentTo(null)}
                      className="hit-44 relative font-semibold text-brand underline underline-offset-2"
                    >
                      send it again
                    </button>
                    .
                  </p>
                ) : (
                  <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    <div className="flex flex-col gap-2">
                      <label htmlFor="forgot-email" className="text-sm font-semibold text-content-primary">
                        Email
                      </label>
                      <input
                        id="forgot-email"
                        type="email"
                        autoComplete="email"
                        inputMode="email"
                        required
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="you@example.com"
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? 'forgot-error' : undefined}
                        className={fieldClass}
                      />
                      {error ? (
                        <p id="forgot-error" role="alert" className="text-sm text-status-error">
                          {error}
                        </p>
                      ) : null}
                    </div>
                    <button type="submit" disabled={isSending} className={`${primaryButtonClass} gap-2`}>
                      {isSending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                      {isSending ? 'Sending' : 'Send link'}
                    </button>
                  </form>
                )}
              </div>

              <div className="mt-4 flex justify-center lg:justify-start">
                <BackToSignIn />
              </div>
            </div>
          </div>

          {/* The sign-in page's photo, computer only: on a phone the form is the whole job. */}
          <div className="hidden lg:block lg:p-4 lg:pl-0">
            <Image
              src="/images/auth-studio.webp"
              alt="Two people at work in a recording studio. Photo by Dwayne Joe on Unsplash."
              width={960}
              height={1200}
              sizes="50vw"
              className="lg:sticky lg:top-4 lg:h-[calc(100vh-32px)] lg:min-h-[560px] lg:w-full lg:rounded-[20px] lg:object-cover lg:grayscale"
            />
          </div>
        </section>
      </div>
    </main>
  );
}
