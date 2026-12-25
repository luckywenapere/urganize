'use client';

import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { CRM_KIND_LABEL, CRM_SOURCE_LABEL, CRM_STAGE_LABEL, LEAD_TYPE_LABEL, type CrmKind, type CrmSource, type CrmStage, type LeadType } from '@/lib/crm/stages';
import { HEALTH_LABEL, type HealthLevel } from '@/lib/crm/health';
import { AtSign, CircleDashed, Handshake, ListOrdered, MessageSquareText, Send, Smartphone, Ticket } from '@/components/icons';
import { initials } from '@/lib/crm/views';
import type { Teammate } from './api';

// Small pieces every CRM screen shares (#1485), drawn to the current standard:
// 60% glass cards on the wallpaper, DM Sans headings, tabular figures for dates and
// counts, shadcn structure, lucide icons.

export const GLASS = 'rounded-xl border border-stroke-control bg-bg-surface/60 shadow-[0_6px_18px_rgb(0_0_0/0.06)] backdrop-blur-sm';

export function Glass({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn(GLASS, className)} {...props} />;
}

export function GlassHeader({ title, hint, action }: { title: ReactNode; hint?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 border-b border-stroke-subtle px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-content-primary">{title}</div>
        {hint ? <div className="text-xs text-content-tertiary">{hint}</div> : null}
      </div>
      {action}
    </div>
  );
}

const KIND_TONE: Record<CrmKind, string> = {
  lead: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  investor: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  partner: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  press: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
};

export function KindBadge({ kind, className }: { kind: CrmKind; className?: string }) {
  return <span className={cn('inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold', KIND_TONE[kind], className)}>{CRM_KIND_LABEL[kind]}</span>;
}

const TYPE_DOT: Record<LeadType, string> = {
  manager: 'bg-emerald-500',
  label: 'bg-violet-500',
  artist: 'bg-sky-500',
  distributor: 'bg-amber-500',
  other: 'bg-zinc-400',
};

/** What a lead is: a quiet chip, a dot and a word (approved 3 Dec 2026). */
export function TypeChip({ type, className }: { type: LeadType; className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full border border-stroke-control px-2 py-0.5 text-[11px] font-medium text-content-secondary', className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', TYPE_DOT[type])} aria-hidden />
      {LEAD_TYPE_LABEL[type]}
    </span>
  );
}

export const SOURCE_ICON: Record<CrmSource, typeof AtSign> = {
  waitlist: ListOrdered,
  feedback_form: MessageSquareText,
  app_signup: Smartphone,
  introduction: Handshake,
  event: Ticket,
  social: AtSign,
  outreach: Send,
  other: CircleDashed,
};

/** Where they came from (approved 3 Dec 2026): an icon and a word, with the short link or channel after it. */
export function SourceChip({ source, detail, className }: { source: CrmSource; detail?: string | null; className?: string }) {
  const Icon = SOURCE_ICON[source];
  return (
    <span className={cn('inline-flex min-w-0 max-w-full items-center gap-1 rounded-full bg-bg-hover px-2 py-0.5 text-[11.5px] font-medium text-content-secondary', className)}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span className="truncate">
        {CRM_SOURCE_LABEL[source]}
        {detail ? <span className="text-content-tertiary"> · {detail}</span> : null}
      </span>
    </span>
  );
}

const HEALTH_TONE: Record<HealthLevel, [string, string]> = {
  healthy: ['bg-brand/15 text-brand', 'bg-brand'],
  quiet: ['bg-amber-500/15 text-amber-700 dark:text-amber-300', 'bg-amber-500'],
  at_risk: ['bg-rose-500/15 text-rose-700 dark:text-rose-300', 'bg-rose-500'],
};

export function HealthBadge({ level }: { level: HealthLevel }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-semibold', HEALTH_TONE[level][0])}>
      <span className={cn('h-1.5 w-1.5 rounded-full', HEALTH_TONE[level][1])} aria-hidden />
      {HEALTH_LABEL[level]}
    </span>
  );
}

export function StageBadge({ stage }: { stage: CrmStage }) {
  return (
    <span className="inline-flex items-center rounded-full border border-stroke-control px-2 py-0.5 text-[11px] font-medium text-content-secondary">
      {CRM_STAGE_LABEL[stage]}
    </span>
  );
}

export function Avatar({ name, kind, size = 'md' }: { name: string; kind?: CrmKind; size?: 'sm' | 'md' | 'lg' }) {
  const sizes = { sm: 'h-6 w-6 text-[10px]', md: 'h-8 w-8 text-[12px]', lg: 'h-14 w-14 text-[18px]' };
  return (
    <span className={cn('flex shrink-0 items-center justify-center rounded-full font-semibold', sizes[size], kind ? KIND_TONE[kind] : 'bg-bg-hover text-content-secondary')}>
      {initials(name)}
    </span>
  );
}

/** A teammate's initials in a small ring: who wrote it, or who it belongs to. */
export function Who({ userId, team, size = 'sm' }: { userId: string | null; team: Teammate[]; size?: 'xs' | 'sm' }) {
  const mate = team.find((member) => member.userId === userId);
  const label = mate ? mate.name : userId ? 'Someone' : 'The app';
  return (
    <span
      title={label}
      aria-label={label}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-800 ring-2 ring-bg-elevated dark:bg-emerald-950 dark:text-emerald-200',
        size === 'xs' ? 'h-5 w-5 text-[9px]' : 'h-7 w-7 text-[10px]'
      )}
    >
      {mate ? initials(mate.name) : userId ? '?' : 'U'}
    </span>
  );
}

export const firstName = (team: Teammate[], userId: string | null): string => {
  if (!userId) return 'The app';
  const mate = team.find((member) => member.userId === userId);
  return mate ? mate.name.split(' ')[0] : 'Someone';
};

export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn('inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent', className)} />;
}

/** "14:05" today, else "3 Dec". */
export function shortWhen(iso: string): string {
  const date = new Date(iso);
  const lagos = (d: Date) => d.toLocaleDateString('en-GB', { timeZone: 'Africa/Lagos' });
  if (lagos(date) === lagos(new Date())) {
    return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });
  }
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });
}
