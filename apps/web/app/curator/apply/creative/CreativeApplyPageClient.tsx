'use client';

// /curator/apply/creative — a designer, content creator, PR person, video
// maker, ads person or influencer applies to take paid jobs (issue #1507).
// The curator apply form's shape: two grouped cards, then a sent screen with
// an "In review" pill. Bank details come after approval, not here.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Logo } from '@urganize/ui';
import { Check, Clock, LinkIcon, MessageSquare, Sparkles, Users, Wallet2 } from '@/components/icons';
import { HONEYPOT_FIELD } from '@/lib/curator-applications';
import {
  CREATIVE_KINDS,
  CREATIVE_KIND_LABELS,
  parseCreativeApplication,
  type CreativeApplicationField,
  type CreativeKind,
} from '@/lib/creative-portal';
import { KIND_ICONS } from '@/components/creative/kind-icons';

const fieldInputClass =
  'mt-1.5 w-full border border-transparent bg-transparent p-0 text-lg text-content-primary outline-none placeholder:text-content-tertiary';

type Receipt = { name: string; kinds: string[] };

export function CreativeApplyPageClient() {
  const [name, setName] = useState('');
  const [kinds, setKinds] = useState<CreativeKind[]>([]);
  const [workUrl, setWorkUrl] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [contact, setContact] = useState('');
  const [note, setNote] = useState('');
  const [trap, setTrap] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ field: CreativeApplicationField | null; message: string } | null>(null);
  const [sent, setSent] = useState<Receipt | null>(null);
  const startedAt = useRef<number>(0);

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const toggleKind = (kind: CreativeKind) => {
    setKinds((current) => (current.includes(kind) ? current.filter((k) => k !== kind) : [...current, kind]));
  };

  const submit = async () => {
    if (sending) return;
    const body = {
      name,
      kinds,
      workUrl,
      minPrice,
      contact,
      note,
      [HONEYPOT_FIELD]: trap,
      startedAt: startedAt.current,
    };
    const parsed = parseCreativeApplication(body);
    if (!parsed.ok) {
      setError({ field: parsed.field, message: parsed.error });
      return;
    }
    setError(null);
    setSending(true);
    try {
      const response = await fetch('/api/curator/creative/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        application?: Receipt;
        error?: string;
        field?: CreativeApplicationField;
      };
      if (!response.ok || !payload.application) {
        setError({ field: payload.field ?? null, message: payload.error || 'We could not send that. Please try again.' });
        return;
      }
      setSent(payload.application);
      window.scrollTo({ top: 0 });
    } catch {
      setError({ field: null, message: 'We could not send that. Check your connection and try again.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen text-content-primary">
      <header className="px-5 pt-[calc(1.25rem+env(safe-area-inset-top,0px))] sm:px-8 sm:pt-8">
        <Logo size="md" priority />
      </header>

      <main className="mx-auto w-full max-w-xl px-5 pb-16 pt-12 sm:pt-16">
        {sent ? (
          <SentState receipt={sent} />
        ) : (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <div className="text-center">
              <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Get paid jobs from artists</h1>
              <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-content-secondary">
                Teams post paid jobs for their releases. You pick the ones you want, deliver, and the money goes
                straight to your bank. We read every application and reply within a week.
              </p>
            </div>

            <Group label="Your work" className="mt-10">
              <Field id="creative-name" icon={Users} label="Your name or brand" error={error?.field === 'name' ? error.message : null}>
                <input
                  id="creative-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Tolu Makes"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  aria-invalid={error?.field === 'name' || undefined}
                  className={fieldInputClass}
                />
              </Field>
              <Field
                id="creative-kinds"
                icon={Sparkles}
                label="What do you do?"
                helper="Pick all that fit."
                error={error?.field === 'kinds' ? error.message : null}
                asGroup
              >
                <div role="group" aria-labelledby="creative-kinds-label" className="mt-2.5 flex flex-wrap gap-2">
                  {CREATIVE_KINDS.map((kind) => {
                    const on = kinds.includes(kind);
                    const Icon = KIND_ICONS[kind];
                    return (
                      <button
                        key={kind}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleKind(kind)}
                        className={`motion-focus inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors ${
                          on
                            ? 'border-brand/60 bg-brand/10 text-brand'
                            : 'border-stroke-default text-content-secondary hover:text-content-primary'
                        }`}
                      >
                        {on ? <Check className="h-4 w-4" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />}
                        {CREATIVE_KIND_LABELS[kind]}
                      </button>
                    );
                  })}
                </div>
              </Field>
              <Field
                id="creative-work"
                icon={LinkIcon}
                label="Show us your work"
                helper="Instagram, Behance, a website or a Drive folder"
                error={error?.field === 'workUrl' ? error.message : null}
              >
                <input
                  id="creative-work"
                  type="url"
                  inputMode="url"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="instagram.com/tolu.makes"
                  value={workUrl}
                  onChange={(event) => setWorkUrl(event.target.value)}
                  aria-invalid={error?.field === 'workUrl' || undefined}
                  className={fieldInputClass}
                />
              </Field>
              <Field
                id="creative-price"
                icon={Wallet2}
                label="Lowest job you take (₦)"
                error={error?.field === 'minPrice' ? error.message : null}
              >
                <input
                  id="creative-price"
                  type="text"
                  inputMode="numeric"
                  placeholder="40,000"
                  value={minPrice}
                  onChange={(event) => setMinPrice(event.target.value.replace(/[^\d,\s]/g, ''))}
                  aria-invalid={error?.field === 'minPrice' || undefined}
                  className={fieldInputClass}
                />
              </Field>
            </Group>

            <Group label="How we reach you" className="mt-8">
              <Field
                id="creative-contact"
                icon={MessageSquare}
                label="WhatsApp or email"
                helper="We only use this to reply to you"
                error={error?.field === 'contact' ? error.message : null}
              >
                <input
                  id="creative-contact"
                  type="text"
                  autoComplete="tel"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="+234 803 555 0199"
                  value={contact}
                  onChange={(event) => setContact(event.target.value)}
                  aria-invalid={error?.field === 'contact' || undefined}
                  className={fieldInputClass}
                />
              </Field>
              <Field
                id="creative-note"
                icon={MessageSquare}
                label="Anything else (optional)"
                error={error?.field === 'note' ? error.message : null}
              >
                <textarea
                  id="creative-note"
                  rows={2}
                  maxLength={500}
                  placeholder="Artists you have worked with, how fast you deliver..."
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  className={`${fieldInputClass} resize-none`}
                />
              </Field>
            </Group>

            {/* Spam trap: hidden from people and from screen readers. A bot fills it. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="creative-website">Website</label>
              <input
                id="creative-website"
                name={HONEYPOT_FIELD}
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={trap}
                onChange={(event) => setTrap(event.target.value)}
                className="border border-transparent"
              />
            </div>

            {error && !error.field ? (
              <p role="alert" className="mt-6 text-center text-sm text-status-error">
                {error.message}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={sending}
              className="motion-focus mt-8 h-14 w-full rounded-2xl bg-brand text-base font-semibold text-content-inverse transition-colors hover:bg-brand-hover disabled:opacity-60"
            >
              {sending ? 'Sending…' : 'Send for review'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

function Group({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <section className={className} aria-label={label}>
      <h2 className="mb-2.5 px-1.5 text-xs font-medium uppercase tracking-[0.08em] text-content-tertiary">{label}</h2>
      <div className="overflow-hidden rounded-2xl bg-bg-surface [&>*+*]:border-t [&>*+*]:border-stroke-default">
        {children}
      </div>
    </section>
  );
}

function Field({
  id,
  icon: Icon,
  label,
  helper,
  error,
  asGroup,
  children,
}: {
  id: string;
  icon: typeof Users;
  label: string;
  helper?: string;
  error?: string | null;
  asGroup?: boolean;
  children: ReactNode;
}) {
  const labelContent = (
    <>
      <Icon className="h-4 w-4 text-content-secondary" aria-hidden="true" />
      {label}
    </>
  );
  return (
    <div className="ml-5 py-4 pr-5">
      {asGroup ? (
        <p id={`${id}-label`} className="flex items-center gap-2 text-sm font-medium text-content-secondary">
          {labelContent}
        </p>
      ) : (
        <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium text-content-secondary">
          {labelContent}
        </label>
      )}
      {children}
      {error ? (
        <p role="alert" className="mt-2 text-xs text-status-error">
          {error}
        </p>
      ) : helper ? (
        <p className="mt-2 text-xs text-content-tertiary">{helper}</p>
      ) : null}
    </div>
  );
}

function SentState({ receipt }: { receipt: Receipt }) {
  return (
    <div className="flex flex-col items-center pt-8 text-center sm:pt-16" role="status">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand/15">
        <Check className="h-7 w-7 text-brand" aria-hidden="true" />
      </span>
      <h1 className="mt-8 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Application sent</h1>
      <p className="mt-3 max-w-sm text-base leading-relaxed text-content-secondary">
        Thanks. We&apos;ll look at your work and reply on WhatsApp or by email within a week. Your bank details come
        after we approve you.
      </p>
      <div className="mt-8 flex w-full items-center gap-4 rounded-2xl bg-bg-surface px-5 py-4 text-left">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-content-primary">{receipt.name}</p>
          <p className="mt-0.5 truncate text-sm text-content-secondary">{receipt.kinds.join(', ')}</p>
        </div>
        <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-stroke-default px-3 text-sm text-content-secondary">
          <Clock className="h-4 w-4" aria-hidden="true" />
          In review
        </span>
      </div>
    </div>
  );
}
