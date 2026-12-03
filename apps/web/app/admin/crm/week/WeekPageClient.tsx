'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth-store';
import { cn } from '@/lib/utils';
import { CalendarRange, ChevronLeft, ChevronRight, TrendingDown } from '@/components/icons';
import { crmRequest, type Teammate, type WeekView } from '@/components/admin/crm/api';
import { Avatar, Glass, GlassHeader, SOURCE_ICON, Who } from '@/components/admin/crm/bits';
import { CrmWeekSkeleton } from '@/components/admin/crm/CrmSkeleton';
import { CRM_SOURCE_LABEL, CRM_STAGE_LABEL, type CrmSource } from '@/lib/crm/stages';
import { addDays, weekStartFor } from '@/lib/crm/week';

// /admin/crm/week — the Monday review (#1485, mock crm-founder-view screens 6
// and 7). Monday to Sunday, Lagos time. Moves are counted from the day the
// stage-move log was added, so earlier weeks show an empty state.

type Payload = { week: WeekView; me: string; team: Teammate[] };

// Week starts are full timestamps (Monday 00:00 in Lagos), as the API gives them.
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });
const shiftWeek = (start: string, weeks: number) => addDays(start, weeks * 7);
const naira = (amount: number) => `₦${Math.round(amount).toLocaleString('en-NG')}`;

function delta(now: number, before: number): { text: string; tone: 'up' | 'down' | 'same' } {
  if (now === before) return { text: 'same', tone: 'same' };
  const diff = now - before;
  return { text: `${diff > 0 ? '+' : ''}${diff} on last week`, tone: diff > 0 ? 'up' : 'down' };
}

function Stat({ value, label, cap, tone = 'same' }: { value: number; label: string; cap: string; tone?: 'up' | 'down' | 'same' | 'warn' }) {
  return (
    <Glass className="p-3">
      <div className="font-mono text-2xl font-semibold leading-none tabular-nums text-content-primary">{value}</div>
      <div className="mt-1 text-[12.5px] text-content-secondary">{label}</div>
      <div
        className={cn(
          'mt-1.5 truncate font-mono text-[11.5px]',
          tone === 'up' ? 'text-brand' : tone === 'warn' ? 'text-amber-700 dark:text-amber-300' : 'text-content-tertiary'
        )}
      >
        {cap}
      </div>
    </Glass>
  );
}

function SourceBars({ rows }: { rows: Array<{ source: CrmSource | null; count: number }> }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  if (!rows.length) return <div className="py-2 text-sm text-content-tertiary">None yet.</div>;
  return (
    <div className="flex flex-col">
      {rows.map((row) => {
        const Icon = row.source ? SOURCE_ICON[row.source] : null;
        return (
          <div key={row.source || 'none'} className="flex items-center gap-3 py-1.5 text-[13.5px]">
            <span className="flex w-[132px] shrink-0 items-center gap-2 text-content-tertiary">
              {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <span className="h-3.5 w-3.5 shrink-0" />}
              <span className="truncate text-content-primary">{row.source ? CRM_SOURCE_LABEL[row.source] : 'Not set'}</span>
            </span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-bg-hover">
              <div className="h-full rounded-full bg-brand" style={{ width: `${(row.count / max) * 100}%` }} />
            </div>
            <span className="w-6 text-right font-mono text-[12.5px] tabular-nums">{row.count}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function WeekPageClient() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.isLoading);
  const [start, setStart] = useState<string | null>(null);
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (wanted: string | null) => {
      setData(null);
      const response = await crmRequest<Payload>(`/api/admin/crm/week${wanted ? `?start=${encodeURIComponent(wanted)}` : ''}`);
      if (!response.ok) {
        if (response.forbidden) router.replace('/dashboard');
        else setError(response.error);
        return;
      }
      setError(null);
      setData(response.data);
    },
    [router]
  );

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/auth');
      return;
    }
    void load(start);
  }, [authLoading, user, router, load, start]);

  if (error) {
    return (
      <Glass className="p-6 text-sm text-status-error" role="alert">
        {error}
      </Glass>
    );
  }
  if (!data) return <CrmWeekSkeleton />;

  const { week, team } = data;
  const now = week.current;
  const before = week.previous;
  const isThisWeek = week.start === weekStartFor(new Date());
  const nothingYet = !week.movesSince || Date.parse(week.movesSince) >= Date.parse(week.end);
  const sunday = addDays(week.start, 6);
  const range = `${dayLabel(week.start)} to ${dayLabel(sunday)}`;
  const newDelta = delta(now.newLeads, before.newLeads);
  const forwardDelta = delta(now.forward, before.forward);
  const trialDelta = delta(now.trialsStarted, before.trialsStarted);
  const names = new Map(now.moves.map((move) => [move.personId, move.name]));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.02em] text-content-primary">This week</h1>
          <p className="text-sm text-content-tertiary">
            {range}, Lagos time{isThisWeek ? '. So far' : ''}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStart(shiftWeek(week.start, -1))}
            aria-label="Week before"
            className="grid h-9 w-9 place-items-center rounded-md border border-stroke-control bg-bg-surface/60 backdrop-blur-sm hover:bg-bg-hover"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setStart(shiftWeek(week.start, 1))}
            disabled={isThisWeek}
            aria-label="Week after"
            className="grid h-9 w-9 place-items-center rounded-md border border-stroke-control bg-bg-surface/60 backdrop-blur-sm hover:bg-bg-hover disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
          {!isThisWeek ? (
            <button type="button" onClick={() => setStart(null)} className="h-9 rounded-md border border-stroke-control bg-bg-surface/60 px-3 text-sm font-medium backdrop-blur-sm hover:bg-bg-hover">
              This week
            </button>
          ) : null}
        </div>
      </div>

      {nothingYet ? (
        <Glass className="px-4 py-8 text-center">
          <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-bg-hover text-content-tertiary">
            <CalendarRange className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="mt-3 text-[15px] font-semibold text-content-primary">Nothing has moved yet</div>
          <p className="mx-auto mt-1 max-w-md text-[13px] text-content-tertiary">
            Moves are counted from the day this page was added. {week.movesSince ? `The first was on ${dayLabel(week.movesSince)}.` : 'The first move a lead makes starts it.'}
          </p>
        </Glass>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Stat value={now.newLeads} label="New leads" cap={newDelta.text} tone={newDelta.tone} />
            <Stat value={now.forward} label="Moved forward" cap={forwardDelta.text} tone={forwardDelta.tone} />
            <Stat value={week.quietCount} label="Quiet now" cap="14+ days, no note" tone={week.quietCount ? 'warn' : 'same'} />
            <Stat value={now.trialsStarted} label="Trials started" cap={trialDelta.text} tone={trialDelta.tone} />
            <Stat value={now.becamePaying.length} label="Became paying" cap={week.becamePayingNaira ? `${naira(week.becamePayingNaira)} a month` : delta(now.becamePaying.length, before.becamePaying.length).text} tone={now.becamePaying.length ? 'up' : 'same'} />
            <Stat value={now.lost.length} label="Lost" cap={now.lost[0]?.reason || delta(now.lost.length, before.lost.length).text} />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Glass className="overflow-hidden">
              <GlassHeader title="Where leads wait" hint="Open leads now, and the usual stay over 30 days" />
              <div className="flex flex-col px-4 pb-4">
                {week.funnel.map((step) => {
                  const max = Math.max(1, ...week.funnel.map((row) => row.open));
                  return (
                    <div key={step.stage} className="flex items-center gap-3 py-1.5 text-[13.5px]">
                      <span className="w-[112px] shrink-0 truncate">{CRM_STAGE_LABEL[step.stage]}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-bg-hover">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${(step.open / max) * 100}%` }} />
                      </div>
                      <span className="w-6 text-right font-mono text-[12.5px] tabular-nums">{step.open}</span>
                      <span className="w-[84px] whitespace-nowrap text-right font-mono text-[11.5px] text-content-tertiary">{step.medianDays === null ? '' : `${step.medianDays} day stay`}</span>
                    </div>
                  );
                })}
                {week.drop ? (
                  <div className="mt-3 flex gap-3 rounded-lg border border-amber-500/30 bg-amber-500/[.08] px-3.5 py-3 text-sm">
                    <TrendingDown className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                    <div>
                      <div className="font-medium text-content-primary">
                        Biggest drop: {CRM_STAGE_LABEL[week.drop.from]} to {CRM_STAGE_LABEL[week.drop.to]}
                      </div>
                      <div className="text-[13px] text-content-secondary">
                        Only {week.drop.movedOn} of {week.drop.reached} who reached {CRM_STAGE_LABEL[week.drop.from]} in the last 60 days moved on.
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </Glass>

            <Glass className="overflow-hidden">
              <GlassHeader title="Moved this week" hint={`${now.forward} forward, ${now.back} back`} />
              <div className="divide-y divide-stroke-subtle">
                {now.moves.length ? (
                  now.moves.slice(0, 12).map((move) => (
                    <Link key={`${move.personId}-${move.at}`} href={`/admin/crm/p/${move.personId}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-bg-hover">
                      <Avatar name={move.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-content-primary">{move.name}</div>
                        <div className="truncate text-xs text-content-tertiary">
                          {CRM_STAGE_LABEL[move.from]} to {CRM_STAGE_LABEL[move.to]}
                        </div>
                      </div>
                      <span className={cn('font-mono text-[11.5px]', move.forward ? 'text-brand' : 'text-amber-700 dark:text-amber-300')}>{move.forward ? 'forward' : 'back'}</span>
                      {move.ownerUserId ? <Who userId={move.ownerUserId} team={team} size="sm" /> : null}
                    </Link>
                  ))
                ) : (
                  <div className="px-4 py-5 text-sm text-content-tertiary">No lead changed stage this week.</div>
                )}
                {now.moves.length > 12 ? <div className="px-4 py-2 text-xs text-content-tertiary">And {now.moves.length - 12} more.</div> : null}
              </div>
            </Glass>

            <Glass className="overflow-hidden">
              <GlassHeader title="Where new leads came from" hint={`${now.newLeads} this week`} />
              <div className="px-4 pb-4">
                <SourceBars rows={now.bySource} />
                <div className="mt-4 border-t border-stroke-subtle pt-3 text-xs font-medium text-content-tertiary">Paying teams, all time</div>
                <SourceBars rows={week.payingBySource} />
              </div>
            </Glass>

            <Glass className="overflow-hidden">
              <GlassHeader title="Went quiet" hint="14 days or more, no note" />
              <div className="divide-y divide-stroke-subtle">
                {week.quiet.length ? (
                  week.quiet.map((row) => (
                    <Link key={row.personId} href={`/admin/crm/p/${row.personId}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-bg-hover">
                      <Avatar name={row.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-content-primary">{row.name}</div>
                        <div className="text-xs text-content-tertiary">
                          {CRM_STAGE_LABEL[row.stage]}, {row.days} days
                        </div>
                      </div>
                      {row.ownerUserId ? <Who userId={row.ownerUserId} team={team} size="sm" /> : null}
                    </Link>
                  ))
                ) : (
                  <div className="px-4 py-5 text-sm text-content-tertiary">Nobody has gone quiet.</div>
                )}
                {week.quietCount > week.quiet.length ? <div className="px-4 py-2 text-xs text-content-tertiary">And {week.quietCount - week.quiet.length} more.</div> : null}
              </div>
            </Glass>
          </div>
          {now.lost.length ? (
            <p className="text-xs text-content-tertiary">
              Lost this week: {now.lost.map((row) => `${names.get(row.personId) || 'one lead'}${row.reason ? ` (${row.reason})` : ''}`).join(', ')}.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
