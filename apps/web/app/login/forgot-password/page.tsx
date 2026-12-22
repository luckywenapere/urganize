'use client';

import { useState } from 'react';
import { Loader2 } from '@/components/icons';
import { AuthFormLayout } from '@/components/auth/AuthFormLayout';
import { fieldClass, primaryButtonClass } from '@/components/auth/auth-form-classes';
import { supabase } from '@/lib/supabase/client';

// #1550 (mock docs/mocks/slow-screens): the sign-in page's layout
// (AuthFormLayout), so going from "Forgot password?" to here feels like the
// same page.

const SEND_FAILED = 'We could not send the link. Check your connection and try again.';
const SEND_TOO_SOON = 'We just sent you a link. Wait a minute before asking for another.';

/** Supabase refuses a second reset email within about a minute (HTTP 429). */
function isRateLimited(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  const message = error instanceof Error ? error.message : '';
  return status === 429 || /seconds|rate limit/i.test(message);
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
    <AuthFormLayout
      heading={sentTo ? 'Check your email' : 'Reset your password'}
      line={
        sentTo ? (
          <>
            We sent a link to <span className="font-semibold text-content-primary">{sentTo}</span>.
          </>
        ) : (
          'Type the email you sign in with. We will send you a link.'
        )
      }
    >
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
    </AuthFormLayout>
  );
}
