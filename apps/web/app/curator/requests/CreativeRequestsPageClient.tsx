'use client';

// /curator/requests — "Jobs": the open paid jobs for the kinds of work on this
// creative's profile (issue #1507, mock screens 3 to 6).
//
// The big number on a card is what the creative takes home, not the budget.
// Opening a card shows the brief, the money line by line and when they get
// paid, then Pick or Pass. First to pick gets it: a creative who loses the race
// is told plainly and the job leaves their list.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CuratorShell } from '@/components/curator/CuratorShell';
import { KIND_ICONS } from '@/components/creative/kind-icons';
import { AlertCircle, ArrowLeft, CalendarDays, Inbox, Loader2, Lock, ShieldCheck } from '@/components/icons';
import { formatNaira } from '@/lib/money';
import {
  CREATIVE_DELIVERY_GRACE_DAYS,
  CREATIVE_KIND_LABELS,
  formatDueDate,
  splitCreativeBudget,
  type CreativeRequestView,
} from '@/lib/creative-portal';
import { useCreativeStore } from '@/stores/useCreativeStore';
import { CreativeJobsSkeleton } from '@/components/loading/CreativeJobsSkeleton';

export function CreativeRequestsPageClient() {
  const me = useCreativeStore((state) => state.me);
  const open = useCreativeStore((state) => state.open);
  const jobsLoaded = useCreativeStore((state) => state.jobsLoaded);
  const jobsError = useCreativeStore((state) => state.jobsError);
  const loadMe = useCreativeStore((state) => state.loadMe);
  const loadJobs = useCreativeStore((state) => state.loadJobs);
  const pick = useCreativeStore((state) => state.pick);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'warn' | 'error'; title: string; body: string } | null>(null);
  const [picked, setPicked] = useState(false);

  useEffect(() => {
    void loadMe();
    void loadJobs();
  }, [loadMe, loadJobs]);

  const selected = open.find((job) => job.id === selectedId) ?? null;

  const onPick = async (job: CreativeRequestView) => {
    if (picking) return;
    setPicking(true);
    setNotice(null);
    const result = await pick(job.id);
    setPicking(false);
    if (result.ok) {
      setSelectedId(null);
      setPicked(true);
      return;
    }
    setSelectedId(null);
    setNotice(
      result.taken
        ? {
            tone: 'warn',
            title: 'Someone picked this first',
            body: 'Another creative picked this job a moment before you. It is off your list now.',
          }
        : { tone: 'error', title: 'You cannot pick this one', body: result.error }
    );
  };

  return (
    <CuratorShell>
      {me === null ? (
        <NotACreative />
      ) : selected ? (
        <JobDetail
          job={selected}
          busy={picking}
          onBack={() => setSelectedId(null)}
          onPick={() => void onPick(selected)}
        />
      ) : (
        <div className="space-y-5">
          <header className="space-y-1.5">
            <h1 className="font-display text-2xl text-content-primary lg:text-[30px] lg:leading-[38px]">Jobs for you</h1>
            <p className="text-sm text-content-secondary">
              {me?.kindLabels.length
                ? `${me.kindLabels.join(', ')}. The amount on each job is what you take home.`
                : 'Paid jobs from artists. The amount on each job is what you take home.'}
            </p>
          </header>

          {me && !me.canBePaid ? (
            <div role="status" className="flex items-start gap-3 rounded-2xl border border-status-warning/30 bg-status-warning/10 p-4 text-sm">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-warning" aria-hidden="true" />
              <div>
                <p className="font-medium text-content-primary">Add your bank details first</p>
                <p className="mt-0.5 text-content-secondary">
                  We send your money straight to your bank, so you need it set up before you pick a job.{' '}
                  <Link href="/curator/jobs#bank" className="font-medium text-brand underline-offset-2 hover:underline">
                    Add bank details
                  </Link>
                </p>
              </div>
            </div>
          ) : null}

          {picked ? (
            <div role="status" className="rounded-2xl border border-brand/30 bg-brand/10 p-4 text-sm">
              <p className="font-medium text-content-primary">You picked it</p>
              <p className="mt-0.5 text-content-secondary">
                The team has 24 hours to pay. We tell you the moment they do.{' '}
                <Link href="/curator/jobs" className="font-medium text-brand underline-offset-2 hover:underline">
                  See my jobs
                </Link>
              </p>
            </div>
          ) : null}

          {notice ? (
            <div
              role="alert"
              className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
                notice.tone === 'warn'
                  ? 'border-status-warning/30 bg-status-warning/10'
                  : 'border-status-error/30 bg-status-error/10'
              }`}
            >
              <AlertCircle
                className={`mt-0.5 h-4 w-4 shrink-0 ${notice.tone === 'warn' ? 'text-status-warning' : 'text-status-error'}`}
                aria-hidden="true"
              />
              <div>
                <p className="font-medium text-content-primary">{notice.title}</p>
                <p className="mt-0.5 text-content-secondary">{notice.body}</p>
              </div>
            </div>
          ) : null}

          {!jobsLoaded || me === undefined ? (
            <CreativeJobsSkeleton />
          ) : jobsError && !open.length ? (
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
          ) : open.length ? (
            <ul className="space-y-3">
              {open.map((job) => (
                <li key={job.id}>
                  <JobCard job={job} onOpen={() => setSelectedId(job.id)} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState />
          )}
        </div>
      )}
    </CuratorShell>
  );
}

function KindBadge({ job }: { job: Pick<CreativeRequestView, 'kind'> }) {
  const Icon = KIND_ICONS[job.kind];
  return (
    <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-stroke-default px-2.5 text-xs font-medium text-content-secondary">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {CREATIVE_KIND_LABELS[job.kind]}
    </span>
  );
}

function releaseLine(job: Pick<CreativeRequestView, 'artistName' | 'releaseTitle'>): string {
  return [job.artistName, job.releaseTitle].filter(Boolean).join(' · ');
}

function JobCard({ job, onOpen }: { job: CreativeRequestView; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="motion-focus block w-full rounded-2xl bg-bg-surface p-4 text-left transition-colors hover:bg-bg-elevated"
    >
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 truncate text-sm text-content-secondary">{releaseLine(job)}</p>
        <KindBadge job={job} />
      </div>
      <p className="mt-2 line-clamp-2 text-base font-medium text-content-primary">{job.brief}</p>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="font-display text-2xl text-content-primary">{formatNaira(job.takeHomeKobo)}</p>
          <p className="text-xs text-content-tertiary">You take home</p>
        </div>
        <p className="inline-flex items-center gap-1.5 text-sm text-content-secondary">
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
          Due {formatDueDate(job.dueOn)}
        </p>
      </div>
    </button>
  );
}

function JobDetail({
  job,
  busy,
  onBack,
  onPick,
}: {
  job: CreativeRequestView;
  busy: boolean;
  onBack: () => void;
  onPick: () => void;
}) {
  const { creativeShareKobo, platformFeeKobo } = splitCreativeBudget(job.budgetKobo);
  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="motion-focus inline-flex h-10 items-center gap-2 rounded-xl pr-3 text-sm text-content-secondary hover:text-content-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All jobs
      </button>

      <section className="rounded-2xl bg-bg-surface p-5">
        <div className="flex items-center gap-2">
          <KindBadge job={job} />
          <span className="text-sm text-content-secondary">Due {formatDueDate(job.dueOn)}</span>
        </div>
        <h1 className="mt-3 font-display text-xl text-content-primary">{releaseLine(job) || 'A rollout'}</h1>
        {job.posterName ? <p className="mt-0.5 text-sm text-content-tertiary">Posted by {job.posterName}</p> : null}
        <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-content-primary">{job.brief}</p>
      </section>

      <section className="rounded-2xl bg-bg-surface p-5" aria-label="The money">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-content-secondary">The team pays</dt>
            <dd className="text-content-primary">{formatNaira(job.budgetKobo)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-content-secondary">Urganize keeps 20%</dt>
            <dd className="text-content-primary">{formatNaira(platformFeeKobo)}</dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-stroke-default pt-2 text-base font-semibold">
            <dt className="text-content-primary">You take home</dt>
            <dd className="text-content-primary">{formatNaira(creativeShareKobo)}</dd>
          </div>
        </dl>
      </section>

      <div className="flex items-start gap-3 rounded-2xl border border-brand/30 bg-brand/10 p-4 text-sm">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
        <p className="text-content-secondary">
          The team pays before you start, and your share goes straight to your bank when they do. If the work is
          not delivered {CREATIVE_DELIVERY_GRACE_DAYS} days after the due date, the team gets its money back and
          your share comes off your next job.
        </p>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onBack}
          className="motion-focus h-12 rounded-2xl border border-stroke-control px-5 text-base font-medium text-content-primary"
        >
          Pass
        </button>
        <button
          type="button"
          onClick={onPick}
          disabled={busy}
          className="motion-focus inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-brand text-base font-semibold text-content-inverse transition-colors hover:bg-brand-hover disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {busy ? 'Picking…' : 'Pick this job'}
        </button>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-bg-surface px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand/15">
        <Inbox className="h-5 w-5 text-brand" aria-hidden="true" />
      </span>
      <p className="mt-4 font-medium text-content-primary">No open jobs right now</p>
      <p className="mt-1 max-w-sm text-sm text-content-secondary">
        New jobs for your kind of work show up here first. Check back soon.
      </p>
    </div>
  );
}

function NotACreative() {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-bg-surface px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-bg-elevated">
        <Lock className="h-5 w-5 text-content-secondary" aria-hidden="true" />
      </span>
      <p className="mt-4 font-medium text-content-primary">Jobs are for approved creatives</p>
      <p className="mt-1 max-w-sm text-sm text-content-secondary">
        Designers, content creators, PR, video, ads and influencers can apply to take paid jobs.
      </p>
      <Link
        href="/curator/apply/creative"
        className="motion-focus mt-5 inline-flex h-11 items-center rounded-2xl bg-brand px-5 text-sm font-semibold text-content-inverse hover:bg-brand-hover"
      >
        Apply
      </Link>
    </div>
  );
}
