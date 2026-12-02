'use client';

// Answers from the feedback form at /feedback (2026-12-02, #1481; mock screen
// 5, docs/mocks/feedback-form). Access is gated server-side by ADMIN_EMAILS:
// the GET doubles as the check and anyone else is sent to /dashboard, like
// the NPS page.

import { Fragment, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, Download } from '@/components/icons';
import { useAuthStore } from '@/lib/auth-store';
import { supabase } from '@/lib/supabase/client';
import { AdminPageSkeleton } from '@/components/loading/AdminPageSkeleton';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import {
  FEEDBACK_FEEL_LABEL,
  FEEDBACK_HELP_LABEL,
  FEEDBACK_QUESTIONS,
  FEEDBACK_VERY_BAR,
  feedbackCsv,
  feedbackSender,
  type FeedbackFeel,
  type FeedbackRow,
  type FeedbackSummary,
} from '@/lib/feedback-form';

type FeedbackAdminResponse = { summary: FeedbackSummary; rows: FeedbackRow[] };

const FEEL_CLASS: Record<FeedbackFeel, string> = {
  very: 'bg-brand/15 text-brand',
  somewhat: 'bg-status-warning/15 text-status-warning',
  not: 'border border-stroke-default text-content-secondary',
};

const SHORT_HELP: Record<string, string> = {
  call: 'Call',
  plan_release: 'Plan a release',
  new_screens: 'New screens',
};

function formatWhen(value: string): string {
  try {
    return new Date(value).toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return value;
  }
}

function StatCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card className="app-glass p-4">
      <p className="text-[13px] text-content-secondary">{label}</p>
      <p className="mt-1 font-display text-[28px] font-bold tabular-nums tracking-[-0.02em] text-content-primary">
        {value}
      </p>
      <p className="text-xs text-content-secondary">{hint}</p>
    </Card>
  );
}

function downloadCsv(rows: FeedbackRow[]) {
  const blob = new Blob([feedbackCsv(rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `urganize-feedback-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function FeedbackAdminPageClient() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuthStore();
  const [data, setData] = useState<FeedbackAdminResponse | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/auth');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const response = await fetch('/api/admin/feedback', {
          headers: { Authorization: `Bearer ${session?.access_token || ''}` },
          cache: 'no-store',
        });
        if (cancelled) return;
        if (!response.ok) {
          router.replace('/dashboard');
          return;
        }
        const payload = (await response.json().catch(() => null)) as FeedbackAdminResponse | null;
        if (!cancelled && payload) setData(payload);
      } catch {
        if (!cancelled) router.replace('/dashboard');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authLoading, router, user]);

  if (authLoading || !user || !data) {
    return (
      <AdminPageSkeleton
        titleWidth="w-40"
        descriptionLines={2}
        statCards={{ count: 3, gridClassName: 'grid-cols-1 sm:grid-cols-3' }}
        table={{ columns: 5, rows: 6 }}
      />
    );
  }

  const { summary, rows } = data;
  const firstDay = rows.length ? new Date(rows[rows.length - 1].createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : null;
  const helpHint = [
    summary.helpCounts.call ? `${summary.helpCounts.call} calls` : '',
    summary.helpCounts.plan_release ? `${summary.helpCounts.plan_release} releases` : '',
    summary.helpCounts.new_screens ? `${summary.helpCounts.new_screens} screens` : '',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <h1 className="font-display text-3xl font-bold tracking-[-0.02em]">Feedback</h1>
        <Button variant="outline" size="sm" onClick={() => downloadCsv(rows)} disabled={rows.length === 0}>
          <Download aria-hidden="true" />
          Export CSV
        </Button>
      </div>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-content-secondary">
        Answers from urganize.app/feedback. Question 1 is the test: {FEEDBACK_VERY_BAR}% or more &ldquo;very
        disappointed&rdquo; means people really need Urganize.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Answers" value={String(summary.total)} hint={firstDay ? `since ${firstDay}` : 'None yet'} />
        <StatCard
          label="Very disappointed"
          value={summary.veryShare === null ? '·' : `${summary.veryShare}%`}
          hint={`${summary.veryCount} of ${summary.total}. The bar is ${FEEDBACK_VERY_BAR}%`}
        />
        <StatCard label="Want to help" value={String(summary.helpers)} hint={helpHint || 'Nobody yet'} />
      </div>

      <Card className="app-glass mt-5 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-stroke-default text-xs text-content-secondary">
              <th className="px-4 py-2.5 font-medium">Who</th>
              <th className="px-4 py-2.5 font-medium">If Urganize went away</th>
              <th className="px-4 py-2.5 font-medium">Will help with</th>
              <th className="px-4 py-2.5 font-medium">Reach on</th>
              <th className="px-4 py-2.5 font-medium">When</th>
              <th className="w-10 px-2 py-2.5" aria-label="Open" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const open = openId === row.id;
              const reach = row.contact || (row.help.length ? row.accountEmail : '') || '';
              return (
                <Fragment key={row.id}>
                  <tr
                    className="cursor-pointer border-b border-stroke-subtle align-top last:border-0 hover:bg-bg-hover/60"
                    onClick={() => setOpenId(open ? null : row.id)}
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className="text-left font-medium text-content-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        aria-expanded={open}
                        onClick={(event) => {
                          event.stopPropagation();
                          setOpenId(open ? null : row.id);
                        }}
                      >
                        {feedbackSender({ name: row.name, accountEmail: row.accountEmail })}
                      </button>
                      <p className="text-xs text-content-secondary">{row.userId ? 'Signed in' : 'Not signed in'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn('inline-flex rounded-md px-2 py-0.5 text-xs font-semibold', FEEL_CLASS[row.feel])}>
                        {FEEDBACK_FEEL_LABEL[row.feel]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-content-secondary">
                      {row.help.length ? row.help.map((kind) => SHORT_HELP[kind]).join(', ') : '·'}
                    </td>
                    <td className="px-4 py-3 text-content-secondary">{reach || '·'}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-content-secondary">
                      {formatWhen(row.createdAt)}
                    </td>
                    <td className="px-2 py-3 text-content-secondary">
                      <ChevronDown aria-hidden="true" className={cn('size-4 transition-transform', open && 'rotate-180')} />
                    </td>
                  </tr>
                  {open ? (
                    <tr className="border-b border-stroke-subtle last:border-0">
                      <td colSpan={6} className="px-4 pb-4 pt-1">
                        <dl className="grid gap-3 text-sm sm:grid-cols-2">
                          {(
                            [
                              [FEEDBACK_QUESTIONS.mainUse, row.mainUse],
                              [FEEDBACK_QUESTIONS.bestFor, row.bestFor],
                              [FEEDBACK_QUESTIONS.better, row.better],
                              [
                                FEEDBACK_QUESTIONS.help,
                                row.help.map((kind) => FEEDBACK_HELP_LABEL[kind]).join('; '),
                              ],
                            ] as const
                          ).map(([question, answer]) => (
                            <div key={question}>
                              <dt className="text-xs text-content-secondary">{question}</dt>
                              <dd className="mt-0.5 whitespace-pre-wrap text-content-primary">
                                {answer || <span className="text-content-secondary">No answer</span>}
                              </dd>
                            </div>
                          ))}
                          {row.accountEmail ? (
                            <div>
                              <dt className="text-xs text-content-secondary">Account</dt>
                              <dd className="mt-0.5 text-content-primary">{row.accountEmail}</dd>
                            </div>
                          ) : null}
                        </dl>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-content-secondary">
                  No answers yet. Share urganize.app/feedback to get the first one.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </Card>
      {rows.length > 0 ? <p className="mt-3 text-xs text-content-secondary">Tap a row to read all the answers.</p> : null}
    </div>
  );
}
