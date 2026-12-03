'use client';

// Hire a creative (issue #1507): the rollout's own page for paid jobs. A team
// posts what it needs (cover art, content, PR, video, ads or an influencer)
// with a brief, a budget and a due date. Approved creatives who do that kind of
// work see it, and the first to pick it gets it. The team then has 24 hours to
// pay; paying sends the creative's share straight to their bank (founder call:
// pay at once, like curator pitches). The team approves the work or asks for
// changes. Not delivered two days after the due date, the team is refunded.
//
// Mock screens 8 to 10. Fetches for itself and is never cached (see SceneName).

import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Check, ExternalLink, Loader2, Lock, Plus, Trash2 } from '@/components/icons';
import { supabase } from '@/lib/supabase/client';
import { formatNaira } from '@/lib/money';
import {
  CREATIVE_DELIVERY_GRACE_DAYS,
  CREATIVE_KINDS,
  CREATIVE_KIND_LABELS,
  TEAM_STATUS_LABELS,
  addDays,
  formatDueDate,
  lagosToday,
  parseCreativeRequest,
  parseChangesNote,
  splitCreativeBudget,
  type CreativeKind,
  type CreativeRequestField,
  type TeamRequestView,
} from '@/lib/creative-portal';
import { KIND_ICONS } from './kind-icons';

type Props = {
  releaseId: string;
  onToast: (message: string, tone: 'success' | 'error' | 'warning') => void;
};

async function authHeaders(json = false): Promise<Record<string, string>> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const headers: Record<string, string> = {};
  if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
  if (json) headers['Content-Type'] = 'application/json';
  return headers;
}

async function readError(response: Response, fallback: string): Promise<string> {
  const payload = (await response.json().catch(() => null)) as { error?: string } | null;
  return payload?.error || fallback;
}

function shortDateTime(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Africa/Lagos',
  }).format(date);
}

export function HireCreativeSection({ releaseId, onToast }: Props) {
  const [requests, setRequests] = useState<TeamRequestView[] | null>(null);
  const [audience, setAudience] = useState<Record<string, number>>({});
  const [loadError, setLoadError] = useState('');
  const [composing, setComposing] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/creatives/requests?releaseId=${encodeURIComponent(releaseId)}`, {
        headers: await authHeaders(),
      });
      if (!response.ok) {
        setLoadError(await readError(response, 'Could not load the jobs.'));
        setRequests((current) => current ?? []);
        return;
      }
      const payload = (await response.json()) as { requests: TeamRequestView[]; audience: Record<string, number> };
      setRequests(payload.requests);
      setAudience(payload.audience ?? {});
      setLoadError('');
    } catch {
      setLoadError('Could not reach Urganize. Check your connection and try again.');
      setRequests((current) => current ?? []);
    }
  }, [releaseId]);

  // Back from Paystack: confirm the payment, then read the list. Read once,
  // imperatively, and the reference is stripped so a reload does not repeat it.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let reference = '';
      try {
        const params = new URLSearchParams(window.location.search);
        reference = params.get('reference') || params.get('trxref') || '';
        if (reference) {
          params.delete('reference');
          params.delete('trxref');
          const query = params.toString();
          window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
        }
      } catch {
        reference = '';
      }
      if (reference.startsWith('urgcreative-')) {
        try {
          const response = await fetch('/api/creatives/checkout/verify', {
            method: 'POST',
            headers: await authHeaders(true),
            body: JSON.stringify({ reference }),
          });
          const payload = (await response.json().catch(() => ({}))) as { state?: string };
          if (!cancelled && (payload.state === 'paid' || payload.state === 'already_paid')) {
            onToast('Paid. The creative can start now.', 'success');
          }
        } catch {
          // The webhook settles it either way; the list below shows the truth.
        }
      }
      if (!cancelled) await load();
    })();
    return () => {
      cancelled = true;
    };
  }, [load, onToast]);

  const active = (requests ?? []).filter((job) => job.status !== 'cancelled');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-xl text-sm text-content-secondary">
          Post a paid job for this rollout. Creatives who do that work see it, and the first to pick it gets it. You
          pay only when someone picks it, and the money goes straight to them.
        </p>
        {!composing ? (
          <button
            type="button"
            onClick={() => setComposing(true)}
            className="motion-focus inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-content-inverse hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New job
          </button>
        ) : null}
      </div>

      {composing ? (
        <NewJobForm
          releaseId={releaseId}
          audience={audience}
          onCancel={() => setComposing(false)}
          onPosted={async () => {
            setComposing(false);
            onToast('Posted. Creatives can pick it now.', 'success');
            await load();
          }}
        />
      ) : null}

      {loadError ? (
        <p role="alert" className="rounded-xl border border-status-error/30 bg-status-error/10 p-3 text-sm text-status-error">
          {loadError}
        </p>
      ) : null}

      {requests === null ? (
        <JobListSkeleton />
      ) : active.length ? (
        <ul className="space-y-3">
          {active.map((job) => (
            <li key={job.id}>
              <TeamJobCard job={job} onChanged={load} onToast={onToast} />
            </li>
          ))}
        </ul>
      ) : !composing ? (
        <div className="rounded-2xl border border-dashed border-stroke-control px-6 py-8 text-center">
          <p className="font-medium text-content-primary">No jobs yet</p>
          <p className="mt-1 text-sm text-content-secondary">
            Need cover art, content, PR, a video, ads or an influencer? Post it here.
          </p>
        </div>
      ) : null}
    </div>
  );
}

function JobListSkeleton() {
  return (
    <ul className="space-y-3" aria-busy="true">
      {[0, 1].map((index) => (
        <li key={index} className="rounded-2xl border border-stroke-default p-4">
          <div className="h-5 w-40 animate-pulse rounded bg-bg-elevated" />
          <div className="mt-3 h-4 w-4/5 animate-pulse rounded bg-bg-elevated" />
          <div className="mt-3 h-9 w-32 animate-pulse rounded-xl bg-bg-elevated" />
        </li>
      ))}
    </ul>
  );
}

function NewJobForm({
  releaseId,
  audience,
  onCancel,
  onPosted,
}: {
  releaseId: string;
  audience: Record<string, number>;
  onCancel: () => void;
  onPosted: () => Promise<void>;
}) {
  const [kind, setKind] = useState<CreativeKind>('cover_art');
  const [brief, setBrief] = useState('');
  const [budget, setBudget] = useState('');
  const [dueOn, setDueOn] = useState(() => addDays(lagosToday(), 7));
  const [error, setError] = useState<{ field: CreativeRequestField | null; message: string } | null>(null);
  const [posting, setPosting] = useState(false);

  const seeing = audience[kind] ?? 0;
  const kindLabel = CREATIVE_KIND_LABELS[kind].toLowerCase();

  const submit = async () => {
    if (posting) return;
    const body = { releaseId, kind, brief, budget, dueOn };
    const parsed = parseCreativeRequest(body);
    if (!parsed.ok) {
      setError({ field: parsed.field, message: parsed.error });
      return;
    }
    setError(null);
    setPosting(true);
    try {
      const response = await fetch('/api/creatives/requests', {
        method: 'POST',
        headers: await authHeaders(true),
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string; field?: CreativeRequestField };
        setError({ field: payload.field ?? null, message: payload.error || 'Could not post it. Try again.' });
        return;
      }
      await onPosted();
    } catch {
      setError({ field: null, message: 'Could not reach Urganize. Check your connection and try again.' });
    } finally {
      setPosting(false);
    }
  };

  const fieldError = (field: CreativeRequestField) =>
    error?.field === field ? (
      <p role="alert" className="mt-1.5 text-xs text-status-error">
        {error.message}
      </p>
    ) : null;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className="space-y-4 rounded-2xl border border-stroke-default p-4 sm:p-5"
    >
      <div>
        <p id="new-job-kind" className="text-sm font-medium text-content-primary">
          What do you need?
        </p>
        <div role="radiogroup" aria-labelledby="new-job-kind" className="mt-2 flex flex-wrap gap-2">
          {CREATIVE_KINDS.map((value) => {
            const on = kind === value;
            const Icon = KIND_ICONS[value];
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setKind(value)}
                className={`motion-focus inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors ${
                  on
                    ? 'border-brand/60 bg-brand/10 text-brand'
                    : 'border-stroke-control text-content-secondary hover:text-content-primary'
                }`}
              >
                {on ? <Check className="h-4 w-4" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />}
                {CREATIVE_KIND_LABELS[value]}
              </button>
            );
          })}
        </div>
        {fieldError('kind')}
      </div>

      <div>
        <label htmlFor="new-job-brief" className="text-sm font-medium text-content-primary">
          Tell them about it
        </label>
        <textarea
          id="new-job-brief"
          rows={3}
          maxLength={2000}
          placeholder="Rain at night in Lagos, warm colours, the artist in it. We send 3 photos. Square 3000px, plus a 9:16 version for stories."
          value={brief}
          onChange={(event) => setBrief(event.target.value)}
          aria-invalid={error?.field === 'brief' || undefined}
          className="mt-1.5 w-full resize-y rounded-xl border border-stroke-control bg-transparent px-3 py-2 text-base text-content-primary outline-none placeholder:text-content-tertiary"
        />
        {fieldError('brief')}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="new-job-budget" className="text-sm font-medium text-content-primary">
            Budget (₦)
          </label>
          <input
            id="new-job-budget"
            type="text"
            inputMode="numeric"
            placeholder="60,000"
            value={budget}
            onChange={(event) => setBudget(event.target.value.replace(/[^\d,\s]/g, ''))}
            aria-invalid={error?.field === 'budget' || undefined}
            className="mt-1.5 h-11 w-full rounded-xl border border-stroke-control bg-transparent px-3 text-base text-content-primary outline-none placeholder:text-content-tertiary"
          />
          {fieldError('budget')}
        </div>
        <div>
          <label htmlFor="new-job-due" className="text-sm font-medium text-content-primary">
            Needed by
          </label>
          <input
            id="new-job-due"
            type="date"
            min={addDays(lagosToday(), 1)}
            value={dueOn}
            onChange={(event) => setDueOn(event.target.value)}
            aria-invalid={error?.field === 'dueOn' || undefined}
            className="mt-1.5 h-11 w-full rounded-xl border border-stroke-control bg-transparent px-3 text-base text-content-primary outline-none"
          />
          {fieldError('dueOn')}
        </div>
      </div>

      {error && !error.field ? (
        <p role="alert" className="text-sm text-status-error">
          {error.message}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-content-secondary">
          {seeing === 1
            ? `1 ${kindLabel} creative will see it.`
            : seeing > 1
              ? `${seeing} ${kindLabel} creatives will see it.`
              : 'Creatives who do this see it as they join.'}{' '}
          You pay only when one picks it.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="motion-focus h-10 rounded-xl border border-stroke-control px-4 text-sm font-medium text-content-primary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={posting}
            className="motion-focus inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-content-inverse hover:bg-brand-hover disabled:opacity-60"
          >
            {posting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {posting ? 'Posting…' : 'Post job'}
          </button>
        </div>
      </div>
    </form>
  );
}

function TeamJobCard({
  job,
  onChanged,
  onToast,
}: {
  job: TeamRequestView;
  onChanged: () => Promise<void>;
  onToast: (message: string, tone: 'success' | 'error' | 'warning') => void;
}) {
  const Icon = KIND_ICONS[job.kind];
  const [busy, setBusy] = useState<'' | 'pay' | 'release' | 'cancel' | 'approve' | 'changes'>('');
  const [askingChanges, setAskingChanges] = useState(false);
  const [changes, setChanges] = useState('');
  const [error, setError] = useState('');

  const call = async (
    action: Exclude<typeof busy, ''>,
    path: string,
    init: RequestInit,
    success: string
  ): Promise<Record<string, unknown> | null> => {
    setBusy(action);
    setError('');
    try {
      const response = await fetch(path, init);
      if (!response.ok) {
        setError(await readError(response, 'Something went wrong. Try again.'));
        await onChanged();
        return null;
      }
      const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (success) onToast(success, 'success');
      return payload;
    } catch {
      setError('Could not reach Urganize. Check your connection and try again.');
      return null;
    } finally {
      setBusy('');
    }
  };

  const pay = async () => {
    const payload = await call(
      'pay',
      `/api/creatives/requests/${job.id}/checkout`,
      { method: 'POST', headers: await authHeaders() },
      ''
    );
    const url = typeof payload?.authorizationUrl === 'string' ? payload.authorizationUrl : '';
    if (url) window.location.assign(url);
  };

  const release = async () => {
    if (await call('release', `/api/creatives/requests/${job.id}/release`, { method: 'POST', headers: await authHeaders() }, 'It is back on the list.')) {
      await onChanged();
    }
  };

  const cancel = async () => {
    if (!window.confirm('Take this job down? Creatives will no longer see it.')) return;
    if (await call('cancel', `/api/creatives/requests/${job.id}`, { method: 'DELETE', headers: await authHeaders() }, 'Taken down.')) {
      await onChanged();
    }
  };

  const approve = async () => {
    const ok = await call(
      'approve',
      `/api/creatives/requests/${job.id}/review`,
      { method: 'POST', headers: await authHeaders(true), body: JSON.stringify({ action: 'approve' }) },
      'Approved.'
    );
    if (ok) await onChanged();
  };

  const sendChanges = async () => {
    const note = parseChangesNote(changes);
    if (!note.ok) {
      setError(note.error);
      return;
    }
    const ok = await call(
      'changes',
      `/api/creatives/requests/${job.id}/review`,
      { method: 'POST', headers: await authHeaders(true), body: JSON.stringify({ action: 'changes', note: note.note }) },
      'Sent. They will deliver again.'
    );
    if (ok) {
      setAskingChanges(false);
      setChanges('');
      await onChanged();
    }
  };

  const { creativeShareKobo, platformFeeKobo } = splitCreativeBudget(job.budgetKobo);

  return (
    <article className="rounded-2xl border border-stroke-default p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-bg-elevated">
          <Icon className="h-4 w-4 text-content-secondary" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold text-content-primary">
            {CREATIVE_KIND_LABELS[job.kind]} · {formatNaira(job.budgetKobo)}
          </p>
          <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-content-secondary">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            Due {formatDueDate(job.dueOn)}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-stroke-default px-2.5 py-1 text-xs text-content-secondary">
          {TEAM_STATUS_LABELS[job.status]}
        </span>
      </div>

      <p className="mt-3 line-clamp-3 whitespace-pre-line text-sm text-content-secondary">{job.brief}</p>

      {job.creativeName && job.status !== 'open' ? (
        <p className="mt-3 text-sm text-content-primary">
          {job.status === 'picked' ? 'Picked by ' : 'Creative: '}
          <span className="font-medium">{job.creativeName}</span>
          {job.creativeWorkUrl ? (
            <>
              {' · '}
              <a
                href={job.creativeWorkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-brand underline-offset-2 hover:underline"
              >
                See their work
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </>
          ) : null}
        </p>
      ) : null}

      {job.status === 'picked' ? (
        <div className="mt-4 space-y-3">
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-content-secondary">{job.creativeName || 'The creative'} gets</dt>
              <dd className="text-content-primary">{formatNaira(creativeShareKobo)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-content-secondary">Urganize</dt>
              <dd className="text-content-primary">{formatNaira(platformFeeKobo)}</dd>
            </div>
          </dl>
          <p className="text-sm text-content-secondary">
            Pay{job.payBy ? ` by ${shortDateTime(job.payBy)}` : ' within 24 hours'}, or the job goes back on the list
            for others. If the work is not delivered {CREATIVE_DELIVERY_GRACE_DAYS} days after the due date, you get
            all your money back.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => void release()}
              disabled={Boolean(busy)}
              className="motion-focus h-11 rounded-xl border border-stroke-control px-4 text-sm font-medium text-content-primary disabled:opacity-60"
            >
              Let someone else
            </button>
            <button
              type="button"
              onClick={() => void pay()}
              disabled={Boolean(busy)}
              className="motion-focus inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-content-inverse hover:bg-brand-hover disabled:opacity-60"
            >
              {busy === 'pay' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Lock className="h-4 w-4" aria-hidden="true" />}
              Pay {formatNaira(job.budgetKobo)}
            </button>
          </div>
        </div>
      ) : null}

      {job.status === 'paid' ? (
        <p className="mt-3 text-sm text-content-secondary">
          {job.changesNote
            ? 'You asked for changes. They will deliver again.'
            : `Paid. ${job.creativeName || 'The creative'} is working on it.`}
        </p>
      ) : null}

      {job.status === 'delivered' ? (
        <div className="mt-4 space-y-3">
          {job.deliveryNote ? (
            <p className="whitespace-pre-line rounded-xl bg-bg-elevated p-3 text-sm text-content-primary">{job.deliveryNote}</p>
          ) : null}
          <ul className="space-y-1.5">
            {job.deliveryLinks.map((link) => (
              <li key={link}>
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 text-sm text-brand underline-offset-2 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{link}</span>
                </a>
              </li>
            ))}
          </ul>
          {askingChanges ? (
            <div>
              <label htmlFor={`changes-${job.id}`} className="text-sm font-medium text-content-primary">
                What should change?
              </label>
              <textarea
                id={`changes-${job.id}`}
                rows={2}
                maxLength={1000}
                value={changes}
                onChange={(event) => setChanges(event.target.value)}
                className="mt-1.5 w-full resize-y rounded-xl border border-stroke-control bg-transparent px-3 py-2 text-base text-content-primary outline-none"
              />
            </div>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            {askingChanges ? (
              <>
                <button
                  type="button"
                  onClick={() => setAskingChanges(false)}
                  className="motion-focus h-11 rounded-xl border border-stroke-control px-4 text-sm font-medium text-content-primary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void sendChanges()}
                  disabled={Boolean(busy)}
                  className="motion-focus h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-content-inverse hover:bg-brand-hover disabled:opacity-60"
                >
                  Send
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setAskingChanges(true)}
                  className="motion-focus h-11 rounded-xl border border-stroke-control px-4 text-sm font-medium text-content-primary"
                >
                  Ask for changes
                </button>
                <button
                  type="button"
                  onClick={() => void approve()}
                  disabled={Boolean(busy)}
                  className="motion-focus inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-content-inverse hover:bg-brand-hover disabled:opacity-60"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Approve
                </button>
              </>
            )}
          </div>
        </div>
      ) : null}

      {job.status === 'approved' ? (
        <p className="mt-3 text-sm text-content-secondary">Approved. {formatNaira(creativeShareKobo)} went to {job.creativeName || 'the creative'}.</p>
      ) : null}

      {job.status === 'refunded' ? (
        <p className="mt-3 text-sm text-content-secondary">
          Not delivered in time, so we refunded your {formatNaira(job.budgetKobo)}. You can post it again.
        </p>
      ) : null}

      {job.status === 'open' ? (
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-sm text-content-secondary">Waiting for a creative to pick it.</p>
          <button
            type="button"
            onClick={() => void cancel()}
            disabled={Boolean(busy)}
            aria-label="Take this job down"
            className="motion-focus inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm text-content-secondary hover:text-status-error disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Take down
          </button>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-3 text-sm text-status-error">
          {error}
        </p>
      ) : null}
    </article>
  );
}
