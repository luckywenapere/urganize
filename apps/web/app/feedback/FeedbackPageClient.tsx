'use client';

// The feedback form (2026-12-02, #1481). Oyin's Google form, on our own page
// in the app's look: the wallpaper, see-through cards, DM Sans. Mock:
// docs/mocks/feedback-form/mock.html (approved 2 Dec). Rules and copy:
// lib/feedback-form.ts. Saved by POST /api/feedback, read in /admin/feedback.

import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, AtSign, Check, Loader2 } from '@/components/icons';
import { AppWallpaperMark } from '@/components/app/AppWallpaper';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuthStore } from '@/lib/auth-store';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import {
  FEEDBACK_FEELS,
  FEEDBACK_FEEL_LABEL,
  FEEDBACK_HELPS,
  FEEDBACK_HELP_HINT,
  FEEDBACK_HELP_LABEL,
  FEEDBACK_LIMITS,
  FEEDBACK_QUESTIONS,
  type FeedbackFeel,
  type FeedbackField,
  type FeedbackHelp,
} from '@/lib/feedback-form';

type Status = 'idle' | 'sending' | 'sent';
type FormError = { field: FeedbackField | null; message: string } | null;

// A choice row: the whole row is the tap target. The real radio or checkbox
// sits inside, visually hidden, so the keyboard and screen readers get the
// native control.
const CHOICE_ROW =
  'flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-input/60 bg-card/50 px-3.5 py-2.5 text-[15px] transition-colors hover:bg-card/80 has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-ring';

const FIELD = 'border-input/60 bg-card/50 text-[15px] md:text-[15px]';

function Question({
  n,
  title,
  optional,
  hint,
  error,
  children,
  id,
}: {
  n: number;
  title: string;
  optional?: boolean;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  id?: string;
}) {
  return (
    <Card className={cn('app-glass p-4 sm:p-5', error && 'ring-1 ring-destructive/70')}>
      <fieldset id={id} tabIndex={-1} className="flex flex-col gap-3 focus:outline-none" aria-describedby={error ? `${id}-error` : undefined}>
        <legend className="mb-3 flex gap-2 text-[16px] font-semibold leading-snug text-foreground">
          <span className="pt-px font-mono text-xs font-normal text-muted-foreground">{n}</span>
          <span>
            {title}
            {optional ? <span className="font-normal text-muted-foreground"> (optional)</span> : null}
          </span>
        </legend>
        {hint ? <p className="-mt-2 text-[13px] text-muted-foreground">{hint}</p> : null}
        {children}
        {error ? (
          <p id={`${id}-error`} className="flex items-center gap-1.5 text-[13px] font-medium text-destructive">
            <AlertCircle aria-hidden="true" className="size-3.5 shrink-0" />
            {error}
          </p>
        ) : null}
      </fieldset>
    </Card>
  );
}

export default function FeedbackPageClient() {
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const [feel, setFeel] = useState<FeedbackFeel | null>(null);
  const [mainUse, setMainUse] = useState('');
  const [bestFor, setBestFor] = useState('');
  const [better, setBetter] = useState('');
  const [help, setHelp] = useState<FeedbackHelp[]>([]);
  const [contact, setContact] = useState('');
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<FormError>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  const signedIn = isAuthenticated && Boolean(user);
  const firstName = (name.trim() || user?.name || '').split(/[\s,]+/)[0] ?? '';

  const toggleHelp = (kind: FeedbackHelp) =>
    setHelp((current) => (current.includes(kind) ? current.filter((item) => item !== kind) : [...current, kind]));

  const showError = (next: NonNullable<FormError>) => {
    setError(next);
    requestAnimationFrame(() => {
      alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (next.field) document.getElementById(`feedback-${next.field}`)?.focus({ preventScroll: true });
    });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (status === 'sending') return;
    if (!feel) {
      showError({ field: 'feel', message: 'Pick one to send your answers.' });
      return;
    }
    setStatus('sending');
    setError(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (signedIn) {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
      }
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers,
        body: JSON.stringify({ feel, mainUse, bestFor, better, help, contact, name, website }),
      });
      if (response.ok) {
        setStatus('sent');
        window.scrollTo({ top: 0 });
        return;
      }
      const payload = (await response.json().catch(() => ({}))) as { error?: string; field?: FeedbackField };
      setStatus('idle');
      showError({
        field: payload.field ?? null,
        message: payload.error || 'We could not send your answers. Please try again.',
      });
    } catch {
      setStatus('idle');
      showError({ field: null, message: 'We could not send your answers. Check your connection and try again.' });
    }
  };

  const fieldError = (field: FeedbackField) => (error?.field === field ? error.message : null);

  return (
    <div className="min-h-dvh text-foreground">
      <AppWallpaperMark />
      <header className="flex items-center justify-between border-b border-border bg-background/40 px-4 py-3.5 backdrop-blur-[18px] sm:px-8">
        <Link href={signedIn ? '/dashboard' : 'https://urganize.app'} aria-label="Urganize">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/urganize-logo.png" alt="" className="app-wordmark h-[18px] w-auto" />
        </Link>
        <span className="text-[13px] text-muted-foreground">Takes about 2 minutes</span>
      </header>

      <main className="mx-auto flex w-full max-w-[620px] flex-col gap-3 px-4 pb-8 pt-4 sm:gap-4 sm:pb-16 sm:pt-10">
        {status === 'sent' ? (
          <Card className="app-glass mt-10 flex flex-col items-center gap-4 px-5 py-10 text-center sm:mt-16">
            <span className="grid size-14 place-items-center rounded-full bg-primary/15 text-primary">
              <Check aria-hidden="true" className="size-7" />
            </span>
            <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.02em]">
              {firstName ? `Thank you, ${firstName}` : 'Thank you'}
            </h1>
            <p className="max-w-sm text-[15px] leading-relaxed text-muted-foreground" role="status">
              {help.length > 0
                ? 'I read every answer myself. You said you can help, so I will be in touch soon.'
                : 'I read every answer myself. It helps me make Urganize better for you.'}
            </p>
            <a
              href={signedIn ? '/dashboard' : 'https://urganize.app'}
              className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'mt-2 h-11 w-full bg-card/60 sm:w-auto')}
            >
              Back to Urganize
            </a>
          </Card>
        ) : (
          <form onSubmit={submit} noValidate className="flex flex-col gap-3 sm:gap-4">
            <div ref={alertRef} className="scroll-mt-4">
              {error ? (
                <div
                  role="alert"
                  className="app-glass mb-3 flex gap-3 rounded-lg border border-destructive/40 bg-card px-3.5 py-3 text-sm sm:mb-4"
                >
                  <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
                  <div>
                    <p className="font-medium leading-snug">
                      {error.field === 'feel' ? 'One answer is missing' : 'Your answers were not sent'}
                    </p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                      {error.field === 'feel'
                        ? 'Question 1 is the only one we need. Pick an option and send again. Nothing you typed is lost.'
                        : `${error.message} Nothing you typed is lost.`}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

            <Card className="app-glass flex flex-col gap-3 p-4 sm:p-6">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-[#c97b3c] text-[13px] font-semibold text-white"
                >
                  OW
                </span>
                <div>
                  <p className="text-sm font-semibold">Oyin Wenapere</p>
                  <p className="text-[13px] text-muted-foreground">Founder, Urganize</p>
                </div>
              </div>
              <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.02em] sm:text-[34px]">
                5 quick questions
              </h1>
              <p className="text-[15px] leading-relaxed text-muted-foreground">
                Hi, it&rsquo;s Oyin. Your answers help me make Urganize better for you. About 2 minutes, and only the
                first question is needed. Thank you.
              </p>
            </Card>

            <Question n={1} id="feedback-feel" title={FEEDBACK_QUESTIONS.feel} error={fieldError('feel')}>
              <div role="radiogroup" aria-required="true" className="flex flex-col gap-2">
                {FEEDBACK_FEELS.map((option) => (
                  <label key={option} className={CHOICE_ROW}>
                    <input
                      type="radio"
                      name="feel"
                      value={option}
                      checked={feel === option}
                      onChange={() => {
                        setFeel(option);
                        if (error?.field === 'feel') setError(null);
                      }}
                      className="peer sr-only"
                    />
                    <span className="grid size-[18px] shrink-0 place-items-center rounded-full border border-input shadow-sm peer-checked:border-primary peer-checked:[&>span]:block">
                      <span className="hidden size-2.5 rounded-full bg-primary" />
                    </span>
                    {FEEDBACK_FEEL_LABEL[option]}
                  </label>
                ))}
              </div>
            </Question>

            <Question n={2} title={FEEDBACK_QUESTIONS.mainUse} optional>
              <Textarea
                aria-label={FEEDBACK_QUESTIONS.mainUse}
                value={mainUse}
                onChange={(event) => setMainUse(event.target.value)}
                maxLength={FEEDBACK_LIMITS.answer}
                rows={2}
                placeholder="For example: keep my team on one plan for a release"
                className={FIELD}
              />
            </Question>

            <Question n={3} title={FEEDBACK_QUESTIONS.bestFor} optional>
              <Textarea
                aria-label={FEEDBACK_QUESTIONS.bestFor}
                value={bestFor}
                onChange={(event) => setBestFor(event.target.value)}
                maxLength={FEEDBACK_LIMITS.answer}
                rows={2}
                placeholder="For example: a manager with two or three artists"
                className={FIELD}
              />
            </Question>

            <Question n={4} title={FEEDBACK_QUESTIONS.better} optional>
              <Textarea
                aria-label={FEEDBACK_QUESTIONS.better}
                value={better}
                onChange={(event) => setBetter(event.target.value)}
                maxLength={FEEDBACK_LIMITS.answer}
                rows={3}
                placeholder="Anything: a missing step, something slow, something confusing"
                className={FIELD}
              />
            </Question>

            <Question n={5} title={FEEDBACK_QUESTIONS.help} optional hint="Pick any.">
              <div className="flex flex-col gap-2">
                {FEEDBACK_HELPS.map((kind) => (
                  <label key={kind} className={CHOICE_ROW}>
                    <input
                      type="checkbox"
                      checked={help.includes(kind)}
                      onChange={() => toggleHelp(kind)}
                      className="peer sr-only"
                    />
                    <span className="grid size-[18px] shrink-0 place-items-center rounded-[5px] border border-input text-primary-foreground shadow-sm peer-checked:border-primary peer-checked:bg-primary peer-checked:[&>svg]:block">
                      <Check aria-hidden="true" className="hidden size-3.5" />
                    </span>
                    <span className="flex-1">
                      <span className="block">{FEEDBACK_HELP_LABEL[kind]}</span>
                      <span className="block text-[12.5px] text-muted-foreground">{FEEDBACK_HELP_HINT[kind]}</span>
                    </span>
                  </label>
                ))}
              </div>
              {help.length > 0 ? (
                <div
                  className={cn(
                    'mt-1 flex flex-col gap-2 rounded-lg bg-muted/60 p-3.5',
                    fieldError('contact') && 'ring-1 ring-destructive/70'
                  )}
                >
                  <label htmlFor="feedback-contact" className="text-sm font-medium leading-none">
                    {FEEDBACK_QUESTIONS.contact}
                    {signedIn ? <span className="font-normal text-muted-foreground"> (optional)</span> : null}
                  </label>
                  <p className="text-[12.5px] text-muted-foreground">
                    {signedIn && user?.email
                      ? `Email or WhatsApp number. Leave it empty and we use ${user.email}.`
                      : 'Email or WhatsApp number. Only used for what you ticked.'}
                  </p>
                  <div className="relative">
                    <AtSign
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      id="feedback-contact"
                      value={contact}
                      onChange={(event) => {
                        setContact(event.target.value);
                        if (error?.field === 'contact') setError(null);
                      }}
                      maxLength={FEEDBACK_LIMITS.contact}
                      autoComplete="email"
                      inputMode="email"
                      placeholder="you@example.com or +234…"
                      aria-invalid={Boolean(fieldError('contact'))}
                      aria-describedby={fieldError('contact') ? 'feedback-contact-error' : undefined}
                      className={cn(FIELD, 'h-11 pl-9')}
                    />
                  </div>
                  {fieldError('contact') ? (
                    <p id="feedback-contact-error" className="flex items-center gap-1.5 text-[13px] font-medium text-destructive">
                      <AlertCircle aria-hidden="true" className="size-3.5 shrink-0" />
                      {fieldError('contact')}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </Question>

            <Question n={6} title={FEEDBACK_QUESTIONS.name} optional>
              <Input
                aria-label={FEEDBACK_QUESTIONS.name}
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={FEEDBACK_LIMITS.name}
                autoComplete="name"
                placeholder="For example: Kemi, Rainfall Music"
                className={cn(FIELD, 'h-11')}
              />
            </Question>

            {/* Hidden from people; a bot that fills it is thanked and ignored. */}
            <div aria-hidden="true" className="absolute left-[-9999px] top-auto h-px w-px overflow-hidden">
              <label>
                Website
                <input tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
              </label>
            </div>

            <div className="sticky bottom-0 -mx-4 border-t border-border bg-background/70 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-[18px] sm:static sm:mx-0 sm:rounded-xl sm:border sm:bg-card/60 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="hidden text-[13px] text-muted-foreground sm:block">Only the Urganize team reads your answers.</p>
                <Button type="submit" size="lg" disabled={status === 'sending'} className="h-11 w-full text-[15px] sm:w-auto">
                  {status === 'sending' ? (
                    <>
                      <Loader2 aria-hidden="true" className="animate-spin" />
                      Sending
                    </>
                  ) : (
                    <>
                      Send answers
                      <ArrowRight aria-hidden="true" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
