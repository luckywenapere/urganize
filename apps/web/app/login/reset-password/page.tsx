'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2 } from '@/components/icons';
import { AuthFormLayout } from '@/components/auth/AuthFormLayout';
import { fieldClass, primaryButtonClass } from '@/components/auth/auth-form-classes';
import { supabase } from '@/lib/supabase/client';
import { MIN_PASSWORD_LENGTH, PASSWORD_TOO_SHORT_ERROR, isPasswordLongEnough } from '@/lib/password-rules';

// #1675: the sign-in page's layout (AuthFormLayout), like forgot password.
// The form is on screen from the first frame. While the reset link is being
// checked the button waits; a link that turns out to be expired swaps the form
// for a way to get a new one.

const SAVE_FAILED = 'We could not save your new password. Check your connection and try again.';
const NO_MATCH = 'The two passwords are different. Type the same one twice.';
const SAME_PASSWORD = 'That is your old password. Choose a new one.';

/** Supabase says why it refused a password; only the rest is a failed save. */
function saveErrorLine(error: { code?: string; message: string }): string {
  if (error.code === 'same_password') return SAME_PASSWORD;
  if (error.code === 'weak_password') return error.message;
  return SAVE_FAILED;
}

type LinkState = 'checking' | 'valid' | 'expired';
type Phase = 'form' | 'saving' | 'saved';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [linkState, setLinkState] = useState<LinkState>('checking');
  const [phase, setPhase] = useState<Phase>('form');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The reset link signs the person in for recovery. A session (or the
  // PASSWORD_RECOVERY event a moment later) means the link worked.
  useEffect(() => {
    let cancelled = false;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (cancelled) return;
      setLinkState((current) => (current === 'valid' ? current : session ? 'valid' : 'expired'));
    }).catch(() => {
      if (!cancelled) setLinkState((current) => (current === 'valid' ? current : 'expired'));
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setLinkState('valid');
    });
    return () => {
      cancelled = true;
      subscription.unsubscribe();
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (phase !== 'form' || linkState !== 'valid') return;
    setError('');
    if (password !== confirmPassword) {
      setError(NO_MATCH);
      return;
    }
    if (!isPasswordLongEnough(password)) {
      setError(PASSWORD_TOO_SHORT_ERROR);
      return;
    }
    setPhase('saving');
    // A crash counts as a failed save too, or the button would stay on Saving.
    const updateError = await supabase.auth.updateUser({ password }).then(
      (result) => result.error,
      () => ({ message: SAVE_FAILED }),
    );
    if (updateError) {
      setError(saveErrorLine(updateError));
      setPhase('form');
      return;
    }
    setPhase('saved');
    redirectTimer.current = setTimeout(() => router.push('/login'), 3000);
  };

  if (linkState === 'expired') {
    return (
      <AuthFormLayout heading="This link has expired" line="Reset links work once and only for a short time. Ask for a new one.">
        <Link href="/login/forgot-password" className={primaryButtonClass}>
          Send me a new link
        </Link>
      </AuthFormLayout>
    );
  }

  if (phase === 'saved') {
    return (
      <AuthFormLayout heading="Password changed" line="Taking you to sign in.">
        <Link href="/login" className={primaryButtonClass}>
          Sign in now
        </Link>
      </AuthFormLayout>
    );
  }

  const checking = linkState === 'checking';
  const saving = phase === 'saving';

  return (
    <AuthFormLayout heading="Set a new password" line={`Use at least ${MIN_PASSWORD_LENGTH} characters.`}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label htmlFor="reset-password" className="text-sm font-semibold text-content-primary">
            New password
          </label>
          <input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'reset-error' : undefined}
            className={fieldClass}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="reset-password-again" className="text-sm font-semibold text-content-primary">
            Type it again
          </label>
          <input
            id="reset-password-again"
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'reset-error' : undefined}
            className={fieldClass}
          />
          {error ? (
            <p id="reset-error" role="alert" className="text-sm text-status-error">
              {error}
            </p>
          ) : null}
        </div>
        <button type="submit" disabled={checking || saving} className={`${primaryButtonClass} gap-2`}>
          {checking || saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {checking ? 'Checking your link' : saving ? 'Saving' : 'Save password'}
        </button>
      </form>
    </AuthFormLayout>
  );
}
