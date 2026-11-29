'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BadgeCheck, BookOpen, ChevronRight, Eye, Loader2, X } from '@/components/icons';
import { DialogPanel } from '@/components/shared/DialogPanel';
import { lockBodyScroll } from '@/lib/body-scroll-lock';
import { supabase } from '@/lib/supabase/client';
import {
  CARD_PARTS,
  FEEDBACK_REASONS,
  FEEDBACK_REASON_LABELS,
  PLAYBOOK_AREA_LABELS,
  isPlaybooksEnabled,
  type FeedbackReason,
  type PlaybookCard,
  type PlaybookSource,
} from '@/lib/playbooks';

/**
 * UrgAns playbooks in the chat (#1448; mock docs/mocks/urgans-playbooks,
 * screens 1 to 3). Three pieces:
 *  - PlaybookSourceLine: "From the Urganize playbook" and one chip per card,
 *    drawn inside the answer's bubble. It reports what was in UrgAns's
 *    instructions for that turn, like BriefAttribution, not a claim about which
 *    sentence came from which card.
 *  - the card sheet a chip opens;
 *  - PlaybookFlagSheet, opened by thumbs down on an answer that used cards.
 * Everything checks the flag itself, because saved chats keep their cards.
 */

async function authHeaders(): Promise<Record<string, string> | null> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : null;
}

/** Sends a thumbs up. Fire and forget: the thumb already shows as chosen. */
export async function sendPlaybookThumbsUp(cards: PlaybookSource[]) {
  const headers = await authHeaders();
  if (!headers) return;
  await fetch('/api/urgans/playbooks/feedback', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'up', cardIds: cards.map((card) => card.id) }),
  }).catch(() => undefined);
}

/** A bottom sheet on a phone, a centred dialog on a wide screen. Same shape as components/admin/Sheet, above the chat. */
function ChatSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => lockBodyScroll(), []);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed inset-0 z-[240]">
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-black/60" />
      <DialogPanel
        label={title}
        onClose={onClose}
        className="absolute inset-x-0 bottom-0 max-h-[calc(100dvh-env(safe-area-inset-top,0px)-1rem)] overflow-y-auto overscroll-contain rounded-t-3xl border-t border-stroke-default bg-bg-surface px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 lg:inset-x-auto lg:bottom-auto lg:left-1/2 lg:top-1/2 lg:w-full lg:max-w-lg lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-3xl lg:border lg:pb-6 lg:pt-5"
      >
        <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-stroke-strong lg:hidden" aria-hidden="true" />
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="motion-focus -mr-1 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-bg-hover text-content-secondary hover:text-content-primary"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </DialogPanel>
    </div>,
    document.body
  );
}

const areaBadge =
  'inline-flex items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand';

const dateLine = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null;

function PlaybookCardSheet({ source, onClose }: { source: PlaybookSource; onClose: () => void }) {
  const [card, setCard] = useState<PlaybookCard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const headers = await authHeaders();
      if (!headers) return;
      try {
        const response = await fetch(`/api/urgans/playbooks/cards/${encodeURIComponent(source.id)}`, { headers });
        const body = (await response.json().catch(() => ({}))) as { card?: PlaybookCard; error?: string };
        if (cancelled) return;
        if (!response.ok || !body.card) setError(body.error || 'Could not open this card.');
        else setCard(body.card);
      } catch {
        if (!cancelled) setError('Could not open this card.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [source.id]);

  const updated = dateLine(card?.publishedAt ?? null);

  return (
    <ChatSheet title={source.title} onClose={onClose}>
      <span className={areaBadge}>
        <BookOpen className="h-3 w-3" aria-hidden="true" />
        {PLAYBOOK_AREA_LABELS[source.area]}
      </span>
      <h2 className="mt-2 font-display text-xl font-semibold leading-snug text-content-primary">{source.title}</h2>
      {error ? (
        <p role="alert" className="mt-4 text-sm text-status-error">
          {error}
        </p>
      ) : !card ? (
        <div className="mt-6 flex justify-center text-content-tertiary">
          <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading" />
        </div>
      ) : (
        <>
          <dl className="mt-4 flex flex-col gap-3">
            {CARD_PARTS.filter(([key]) => String(card[key]).trim()).map(([key, label]) => (
              <div key={key}>
                <dt className="text-xs font-medium text-content-secondary">{label}</dt>
                <dd className="mt-0.5 text-sm leading-6 text-content-primary">{String(card[key])}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex items-start gap-2 border-t border-stroke-default pt-3 text-xs leading-5 text-content-secondary">
            <BadgeCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
            <span>{[card.sourceNote || 'From Urganize', updated ? `updated ${updated}` : null].filter(Boolean).join(' · ')}</span>
          </div>
        </>
      )}
    </ChatSheet>
  );
}

/** Under-the-answer line: what the answer used, one chip per card. */
export function PlaybookSourceLine({ cards }: { cards: PlaybookSource[] }) {
  const [open, setOpen] = useState<PlaybookSource | null>(null);
  if (!isPlaybooksEnabled() || cards.length === 0) return null;
  const areas = [...new Set(cards.map((card) => PLAYBOOK_AREA_LABELS[card.area]))].join(', ');

  return (
    <div className="mt-3 border-t border-stroke-default pt-2.5">
      <p className="flex items-center gap-1.5 text-xs font-medium text-content-secondary">
        <BookOpen className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
        From the Urganize playbook · {areas}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => setOpen(card)}
            className="motion-focus motion-press inline-flex h-8 items-center gap-1 rounded-full border border-stroke-default bg-bg-base/60 px-3 text-xs font-medium text-content-primary transition-colors hover:border-brand/60 hover:bg-brand/[0.08]"
          >
            {card.title}
            <ChevronRight className="h-3 w-3 text-content-tertiary" aria-hidden="true" />
          </button>
        ))}
      </div>
      {open ? <PlaybookCardSheet source={open} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

/** "What was off?": thumbs down on an answer that used cards. */
export function PlaybookFlagSheet({
  cards,
  question,
  answer,
  onClose,
  onSent,
}: {
  cards: PlaybookSource[];
  question: string;
  answer: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const [reason, setReason] = useState<FeedbackReason | null>(null);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!reason || sending) return;
    setSending(true);
    setError(null);
    try {
      const headers = await authHeaders();
      if (!headers) throw new Error('signed out');
      const response = await fetch('/api/urgans/playbooks/feedback', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'down',
          cardIds: cards.map((card) => card.id),
          reason,
          note,
          question,
          answer,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(body.error || 'Could not send that. Try again.');
        return;
      }
      onSent();
    } catch {
      setError('Could not send that. Try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <ChatSheet title="What was off?" onClose={onClose}>
      <h2 className="font-display text-xl font-semibold text-content-primary">What was off?</h2>
      <div role="radiogroup" aria-label="What was off" className="mt-3 flex flex-wrap gap-2">
        {FEEDBACK_REASONS.map((value) => {
          const on = reason === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setReason(value)}
              className={`motion-focus inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium transition-colors ${
                on
                  ? 'border-brand bg-brand/10 text-brand'
                  : 'border-stroke-default text-content-primary hover:bg-bg-hover'
              }`}
            >
              {FEEDBACK_REASON_LABELS[value]}
            </button>
          );
        })}
      </div>
      <label htmlFor="playbook-flag-note" className="mt-4 block text-sm font-medium text-content-primary">
        What would you do instead? (optional)
      </label>
      <textarea
        id="playbook-flag-note"
        value={note}
        onChange={(event) => setNote(event.target.value.slice(0, 1000))}
        rows={3}
        className="motion-focus mt-2 w-full resize-none rounded-xl border border-stroke-control bg-bg-base px-3 py-2 text-[15px] leading-6 text-content-primary outline-none placeholder:text-content-tertiary focus:border-brand"
      />
      <p className="mt-3 flex gap-2 text-xs leading-5 text-content-secondary">
        <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        The Urganize team will see this question, the answer and your note. Nothing else from your chat.
      </p>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-status-error">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => void send()}
        disabled={!reason || sending}
        className="motion-focus mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-content-inverse transition-colors hover:bg-brand-hover disabled:opacity-50"
      >
        {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        Send to Urganize
      </button>
    </ChatSheet>
  );
}
