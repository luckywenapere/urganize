'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { crmRequest, type TeamHealthRow } from './api';
import { Avatar, Glass, HealthBadge } from './bits';
import { SkeletonBlock } from '@/components/loading/SkeletonBlock';

// Paying teams, most at risk first (#1485, mock crm-founder-view screen 8).
// Read from the app when it opens; nothing is written.

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });

function active(days: number | null): string {
  if (days === null) return 'Never';
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${days} days`;
}

function Stat({ value, label, cap, tone }: { value: number; label: string; cap: string; tone?: 'warn' | 'risk' }) {
  return (
    <Glass className="px-4 py-3">
      <div className="font-mono text-xl font-semibold tabular-nums text-content-primary">{value}</div>
      <div className="text-xs text-content-secondary">{label}</div>
      <div className={cn('mt-1 text-[11.5px]', tone === 'risk' ? 'text-rose-700 dark:text-rose-300' : tone === 'warn' ? 'text-amber-700 dark:text-amber-300' : 'text-content-tertiary')}>{cap}</div>
    </Glass>
  );
}

export function PayingTeamsSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading paying teams">
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <SkeletonBlock key={i} className="h-[84px] w-full rounded-xl" />
        ))}
      </div>
      <SkeletonBlock className="h-[260px] w-full rounded-xl" />
    </div>
  );
}

export function PayingTeams() {
  const [teams, setTeams] = useState<TeamHealthRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void crmRequest<{ teams: TeamHealthRow[] }>('/api/admin/crm/health').then((response) => {
      if (response.ok) setTeams(response.data.teams);
      else setError(response.error);
    });
  }, []);

  if (error) return <Glass className="p-4 text-sm text-status-error" role="alert">{error}</Glass>;
  if (!teams) return <PayingTeamsSkeleton />;

  const count = (level: TeamHealthRow['health']['level']) => teams.filter((row) => row.health.level === level).length;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        <Stat value={count('healthy')} label="Healthy" cap="Active in the last 7 days" />
        <Stat value={count('quiet')} label="Quiet" cap="8 to 20 days" tone="warn" />
        <Stat value={count('at_risk')} label="At risk" cap="21+ days, a failed payment, or quiet before renewal" tone="risk" />
      </div>
      <Glass className="overflow-x-auto">
        {teams.length ? (
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-stroke-subtle text-xs text-content-tertiary">
                {['Person', 'Team', 'Plan', 'Last active', 'Releases this month', 'Renews', 'How they are doing'].map((head) => (
                  <th key={head} scope="col" className="px-4 py-2.5 font-medium">
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {teams.map((row) => (
                <tr key={row.personId} className="whitespace-nowrap border-t border-stroke-subtle first:border-t-0 hover:bg-bg-hover">
                  <td className="px-4 py-3">
                    <Link href={`/admin/crm/p/${row.personId}`} className="flex items-center gap-2.5 font-medium text-content-primary hover:underline">
                      <Avatar name={row.name} size="sm" />
                      <span className="truncate">{row.name}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-content-secondary">{row.teamName || '·'}</td>
                  <td className="px-4 py-3">{row.planLabel || '·'}</td>
                  <td className={cn('px-4 py-3 font-mono text-[13px]', row.health.quietDays === null || row.health.quietDays > 7 ? 'text-amber-700 dark:text-amber-300' : '')}>{active(row.health.quietDays)}</td>
                  <td className="px-4 py-3 font-mono text-[13px] tabular-nums">{row.releasesThisMonth}</td>
                  <td className="px-4 py-3 font-mono text-[13px]">{row.renewsAt ? shortDate(row.renewsAt) : '·'}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-start gap-1">
                      <HealthBadge level={row.health.level} />
                      {row.health.why ? <span className="text-xs text-content-tertiary">{row.health.why}</span> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="px-4 py-6 text-sm text-content-tertiary">No paying teams in the CRM yet. Bring in app users from Bring in, take out, and paying teams show here.</div>
        )}
      </Glass>
      <p className="text-xs text-content-tertiary">Read from the app when you open it. Last active is the last day anyone on the team opened Urganize.</p>
    </div>
  );
}
