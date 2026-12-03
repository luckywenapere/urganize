'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth-store';
import { Building2, ClipboardPaste, Pencil, Plus, Sparkles, UserRoundCheck } from '@/components/icons';
import { crmRequest, type Followup, type Note, type Person, type Teammate } from '@/components/admin/crm/api';
import { Avatar, firstName, Glass, GlassHeader, StageBadge, Who } from '@/components/admin/crm/bits';
import { CrmPersonSkeleton } from '@/components/admin/crm/CrmSkeleton';
import { dueLabel } from '@/lib/crm/views';

// /admin/crm/company/[companyId] — a label or fund on one page (#1485, mock
// screen 11): who is there, who decides, and everything said by anyone there.

type Payload = {
  company: { id: string; name: string; about: string | null };
  people: Person[];
  summary: string | null;
  linked: { teamName: string | null; state: string | null } | null;
  notes: Array<Note & { personId: string }>;
  followups: Followup[];
};

const ICON: Record<string, typeof Pencil> = { typed: Pencil, pasted_chat: ClipboardPaste, pasted_email: ClipboardPaste, app: Sparkles, import: Plus, stage: UserRoundCheck };

export default function CompanyPageClient({ companyId }: { companyId: string }) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.isLoading);
  const [data, setData] = useState<Payload | null>(null);
  const [ctx, setCtx] = useState<{ me: string; team: Teammate[]; today: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [company, overview] = await Promise.all([
      crmRequest<Payload>(`/api/admin/crm/companies/${companyId}`),
      crmRequest<{ me: string; team: Teammate[]; today: string }>('/api/admin/crm'),
    ]);
    if (!company.ok) {
      if (company.forbidden) router.replace('/dashboard');
      else setError(company.error);
      return;
    }
    setData(company.data);
    if (overview.ok) setCtx({ me: overview.data.me, team: overview.data.team, today: overview.data.today });
  }, [companyId, router]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/auth');
      return;
    }
    void load();
  }, [authLoading, user, router, load]);

  if (error) return <Glass className="p-6 text-sm text-status-error" role="alert">{error}</Glass>;
  if (!data || !ctx) return <CrmPersonSkeleton />;

  const names = new Map(data.people.map((person) => [person.id, person.name]));
  const nextFor = (personId: string) => data.followups.find((row) => row.personId === personId);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-bg-hover">
            <Building2 className="h-6 w-6 text-content-secondary" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-[28px] font-bold leading-tight tracking-[-0.02em]">{data.company.name}</h1>
            <div className="text-sm text-content-tertiary">
              {data.people.length} {data.people.length === 1 ? 'person' : 'people'} in the CRM
            </div>
          </div>
        </div>

        <h2 className="mt-2 text-sm font-semibold">People here</h2>
        <Glass className="divide-y divide-stroke-subtle overflow-hidden">
          {data.people.map((person) => {
            const next = nextFor(person.id);
            return (
              <Link key={person.id} href={`/admin/crm/p/${person.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-bg-hover">
                <Avatar name={person.name} kind={person.kind} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">
                    {person.name}
                    {person.role ? <span className="font-normal text-content-tertiary"> · {person.role}</span> : null}
                  </div>
                  <div className="truncate text-xs text-content-tertiary">{next ? `${next.title}, ${dueLabel(next, ctx.today)}` : 'No next step'}</div>
                </div>
                <StageBadge stage={person.stage} />
                {person.ownerUserId ? <Who userId={person.ownerUserId} team={ctx.team} /> : null}
              </Link>
            );
          })}
        </Glass>

        <h2 className="mt-2 text-sm font-semibold">History, everyone here</h2>
        <ol className="relative flex flex-col gap-4 pl-1">
          <span aria-hidden="true" className="absolute bottom-2 left-[13px] top-2 w-px bg-stroke-strong" />
          {data.notes.map((entry) => {
            const Icon = ICON[entry.source] || Pencil;
            return (
              <li key={entry.id} className="relative flex gap-3">
                <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-stroke-control bg-bg-surface">
                  <Icon className="h-3 w-3 text-content-tertiary" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[11px] text-content-tertiary">
                    {new Date(entry.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })} ·{' '}
                    <span className="font-sans">{entry.authorUserId ? firstName(ctx.team, entry.authorUserId) : 'from the app'}</span>
                  </div>
                  <div className="mt-0.5 whitespace-pre-line text-sm">
                    <b>{(names.get(entry.personId) || '').split(' ')[0]}:</b> {entry.body}
                  </div>
                </div>
              </li>
            );
          })}
          {!data.notes.length ? <li className="pl-9 text-sm text-content-tertiary">No notes yet.</li> : null}
        </ol>
      </div>
      <div className="flex flex-col gap-4">
        <Glass className="p-4">
          <div className="text-xs font-semibold text-content-tertiary">Where things stand</div>
          <div className="mt-1.5 text-sm leading-relaxed">{data.summary || 'A short summary shows here once there are two or more notes.'}</div>
          {data.summary ? <div className="mt-2 text-[11px] text-content-tertiary">Written by AI from the notes here</div> : null}
        </Glass>
        <Glass className="overflow-hidden">
          <GlassHeader title="In the app" />
          <div className="p-4 text-sm text-content-secondary">
            {data.linked ? `${data.linked.teamName || 'A team'} is in the app.` : 'Nobody here has signed up with an email we have.'}
          </div>
        </Glass>
      </div>
    </div>
  );
}
