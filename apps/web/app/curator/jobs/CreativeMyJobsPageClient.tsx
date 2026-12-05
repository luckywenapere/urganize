'use client';

// /curator/jobs — "My jobs": every job this creative picked (issue #1507, mock
// screen 7). One card each, with where it is and every step dated. A paid job
// carries the delivery form; a job the team sent back carries their note.

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CuratorShell } from '@/components/curator/CuratorShell';
import { KIND_ICONS } from '@/components/creative/kind-icons';
import { Check, Clock, ExternalLink, Loader2 } from '@/components/icons';
import { formatNaira } from '@/lib/money';
import {
  CREATIVE_KIND_LABELS,
  CREATIVE_STATUS_LABELS,
  formatDueDate,
  parseDelivery,
  type CreativeRequestView,
} from '@/lib/creative-portal';
import { useCreativeStore } from '@/stores/useCreativeStore';
import { CreativeJobsSkeleton } from '@/components/loading/CreativeJobsSkeleton';
import { PayoutAccountSection } from '@/components/curator/PayoutAccountSection';
import { ACCEPT_CREATIVE_TERMS, CREATIVE_TERMS } from '@/lib/creative-terms';
import { loadPayoutAccount } from '@/lib/pitch-payments-client';
import type { CuratorPayoutAccount } from '@/types/pitch-payments';

function shortDate(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' }).format(date);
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

export function CreativeMyJobsPageClient() {
  const me = useCreativeStore((state) => state.me);
  const mine = useCreativeStore((state) => state.mine);
  const sentByRequest = useCreativeStore((state) => state.sentByRequest);
  const earnedKobo = useCreativeStore((state) => state.earnedKobo);
  const jobsLoaded = useCreativeStore((state) => state.jobsLoaded);
  const jobsError = useCreativeStore((state) => state.jobsError);
  const loadMe = useCreativeStore((state) => state.loadMe);
  const loadJobs = useCreativeStore((state) => state.loadJobs);

  useEffect(() => {
    void loadMe();
    void loadJobs();
  }, [loadMe, loadJobs]);

  const going = mine.filter((job) => job.status === 'picked' || job.status === 'paid' || job.status === 'delivered');
  const done = mine.filter((job) => job.status === 'approved' || job.status === 'refunded' || job.status === 'cancelled');

  return (
    <CuratorShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl text-content-primary lg:text-[30px] lg:leading-[38px]">My jobs</h1>
            <p className="text-sm text-content-secondary">Jobs you picked, and what reached your bank.</p>
          </div>
          {earnedKobo > 0 ? (
            <div className="text-right">
              <p className="font-display text-2xl text-content-primary">{formatNaira(earnedKobo)}</p>
              <p className="text-xs text-content-tertiary">Sent to your bank</p>
            </div>
          ) : null}
        </header>

        {me && me.owedKobo > 0 ? (
          <p className="rounded-2xl border border-status-warning/30 bg-status-warning/10 p-4 text-sm text-content-secondary">
            {formatNaira(me.owedKobo)} from a missed job comes off your next one.
          </p>
        ) : null}

        {!jobsLoaded ? (
          <CreativeJobsSkeleton rows={2} />
        ) : jobsError && !mine.length ? (
          <div role="alert" className="rounded-2xl bg-bg-surface p-5 text-sm">
            <p className="text-content-primary">{jobsError}</p>
            <button
              type="button"
              onClick={() => void loadJobs()}
              className="motion-focus mt-3 h-10 rounded-xl border border-stroke-control px-4 text-sm font-medium text-content-primary"
            >
              Try again
            </button>
          </div>
        ) : !mine.length ? (
          <div className="rounded-2xl bg-bg-surface px-6 py-10 text-center">
            <p className="font-medium text-content-primary">No jobs yet</p>
            <p className="mt-1 text-sm text-content-secondary">Pick one from your open jobs and it shows here.</p>
            <Link
              href="/curator/requests"
              className="motion-focus mt-5 inline-flex h-11 items-center rounded-2xl bg-brand px-5 text-sm font-semibold text-content-inverse hover:bg-brand-hover"
            >
              See open jobs
            </Link>
          </div>
        ) : (
          <>
            {going.length ? (
              <section className="space-y-3" aria-label="Going now">
                <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-content-tertiary">Going now</h2>
                {going.map((job) => (
                  <JobCard key={job.id} job={job} sentKobo={sentByRequest[job.id]} />
                ))}
              </section>
            ) : null}
            {done.length ? (
              <section className="space-y-3" aria-label="Finished">
                <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-content-tertiary">Finished</h2>
                {done.map((job) => (
                  <JobCard key={job.id} job={job} sentKobo={sentByRequest[job.id]} />
                ))}
              </section>
            ) : null}
          </>
        )}

        <BankDetails />
      </div>
    </CuratorShell>
  );
}

function Step({ label, at, done }: { label: string; at: string; done: boolean }) {
  return (
    <li className="flex items-center gap-3 text-sm">
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
          done ? 'bg-brand text-content-inverse' : 'border border-stroke-control'
        }`}
        aria-hidden="true"
      >
        {done ? <Check className="h-3 w-3" /> : null}
      </span>
      <span className={`flex-1 ${done ? 'text-content-primary' : 'text-content-tertiary'}`}>{label}</span>
      {at ? <span className="font-mono text-xs text-content-tertiary">{at}</span> : null}
      <span className="sr-only">{done ? 'done' : 'not yet'}</span>
    </li>
  );
}

function JobCard({ job, sentKobo }: { job: CreativeRequestView; sentKobo: number | undefined }) {
  const Icon = KIND_ICONS[job.kind];
  const title = [CREATIVE_KIND_LABELS[job.kind], job.releaseTitle].filter(Boolean).join(' · ');
  const paidStep = job.paidAt || job.status === 'paid' || job.status === 'delivered' || job.status === 'approved';
  return (
    <article className="rounded-2xl bg-bg-surface p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-bg-elevated">
          <Icon className="h-4 w-4 text-content-secondary" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold text-content-primary">{title}</p>
          <p className="truncate text-sm text-content-secondary">
            {[job.artistName, `Due ${formatDueDate(job.dueOn)}`].filter(Boolean).join(' · ')}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-stroke-default px-2.5 py-1 text-xs text-content-secondary">
          {CREATIVE_STATUS_LABELS[job.status]}
        </span>
      </div>

      {job.status !== 'cancelled' ? (
        <ol className="mt-4 space-y-2">
          <Step label="You picked it" at="" done />
          <Step
            label={`Team paid ${formatNaira(job.budgetKobo)}`}
            at={shortDate(job.paidAt)}
            done={Boolean(paidStep) && job.status !== 'picked'}
          />
          <Step
            label={job.deliveryLinks.length ? `You delivered ${job.deliveryLinks.length === 1 ? '1 file' : `${job.deliveryLinks.length} files`}` : 'You deliver'}
            at={shortDate(job.deliveredAt)}
            done={Boolean(job.deliveredAt)}
          />
          {job.status === 'refunded' ? (
            <Step label="Refunded to the team" at={shortDate(job.refundedAt)} done />
          ) : (
            <Step label="The team approves" at={shortDate(job.approvedAt)} done={job.status === 'approved'} />
          )}
        </ol>
      ) : null}

      {job.status === 'picked' ? (
        <p className="mt-4 flex items-start gap-2 text-sm text-content-secondary">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Waiting for the team to pay{job.payBy ? `, by ${shortDateTime(job.payBy)}` : ''}. Do not start until they do.
        </p>
      ) : null}

      {job.status === 'approved' || job.status === 'delivered' || job.status === 'paid' ? (
        sentKobo !== undefined ? (
          <p className="mt-4 text-sm text-content-secondary">
            {formatNaira(sentKobo)} {job.status === 'approved' ? 'went' : 'is on its way'} to your bank.
          </p>
        ) : null
      ) : null}

      {job.status === 'refunded' ? (
        <p className="mt-4 text-sm text-content-secondary">
          It was not delivered in time, so the team got its money back. Your share of it comes off your next job.
        </p>
      ) : null}

      {job.status === 'paid' ? <DeliverForm job={job} /> : null}

      {job.status === 'delivered' && job.deliveryLinks.length ? (
        <ul className="mt-4 space-y-1.5">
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
      ) : null}
    </article>
  );
}

function DeliverForm({ job }: { job: CreativeRequestView }) {
  const deliver = useCreativeStore((state) => state.deliver);
  const [links, setLinks] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async () => {
    if (sending) return;
    const input = { note, links: links.split(/\s+/).filter(Boolean) };
    const parsed = parseDelivery(input);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError('');
    setSending(true);
    const result = await deliver(job.id, { note: parsed.note ?? '', links: parsed.links });
    setSending(false);
    if (!result.ok) setError(result.error);
  };

  return (
    <form
      className="mt-4 space-y-3 border-t border-stroke-default pt-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {job.changesNote ? (
        <div className="rounded-xl border border-status-warning/30 bg-status-warning/10 p-3 text-sm">
          <p className="font-medium text-content-primary">The team asked for changes</p>
          <p className="mt-0.5 whitespace-pre-line text-content-secondary">{job.changesNote}</p>
        </div>
      ) : null}
      <div>
        <label htmlFor={`links-${job.id}`} className="text-sm font-medium text-content-secondary">
          Links to the work
        </label>
        <textarea
          id={`links-${job.id}`}
          rows={2}
          placeholder="drive.google.com/... (one per line)"
          value={links}
          onChange={(event) => setLinks(event.target.value)}
          className="mt-1.5 w-full resize-none rounded-xl border border-stroke-control bg-transparent px-3 py-2 text-base text-content-primary outline-none placeholder:text-content-tertiary"
        />
      </div>
      <div>
        <label htmlFor={`note-${job.id}`} className="text-sm font-medium text-content-secondary">
          Note for the team (optional)
        </label>
        <textarea
          id={`note-${job.id}`}
          rows={2}
          maxLength={2000}
          placeholder="Two sizes: square and 9:16."
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className="mt-1.5 w-full resize-none rounded-xl border border-stroke-control bg-transparent px-3 py-2 text-base text-content-primary outline-none placeholder:text-content-tertiary"
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-status-error">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={sending}
        className="motion-focus inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand text-base font-semibold text-content-inverse transition-colors hover:bg-brand-hover disabled:opacity-60"
      >
        {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {sending ? 'Sending…' : 'Deliver the work'}
      </button>
    </form>
  );
}


/**
 * Where a creative adds the bank account their share is paid to (#1507). The
 * same card a curator uses; the Earnings page it lives on for curators is cut
 * with paid pitches (URG-319), so a creative sets it up here instead.
 */
function BankDetails() {
  const loadMe = useCreativeStore((state) => state.loadMe);
  const [account, setAccount] = useState<CuratorPayoutAccount | null | undefined>(undefined);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const result = await loadPayoutAccount();
    if (result.ok) {
      setAccount(result.data.account);
      setError('');
    } else {
      setError(result.error);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div id="bank" className="scroll-mt-24 space-y-3">
      <h2 className="text-sm font-semibold text-content-primary">Bank details</h2>
      {error ? (
        <p role="alert" className="text-sm text-status-error">
          {error}
        </p>
      ) : account === undefined ? (
        <div className="h-24 animate-pulse rounded-xl bg-bg-surface" aria-hidden="true" />
      ) : (
        <PayoutAccountSection
          account={account}
          terms={CREATIVE_TERMS}
          acceptLabel={ACCEPT_CREATIVE_TERMS}
          emptyLine="Add the bank account your share is paid to. Teams pay you through Urganize when they pay for a job."
          onSaved={() => {
            void load();
            void loadMe({ force: true });
          }}
        />
      )}
    </div>
  );
}
