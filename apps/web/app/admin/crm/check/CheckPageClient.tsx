'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth-store';
import { Button } from '@/components/ui/button';
import { Merge, Search, ShieldCheck, User, UserPlus } from '@/components/icons';
import { crmRequest, type BoxResult, type Person, type Teammate } from '@/components/admin/crm/api';
import { Avatar, firstName, Glass, shortWhen, Spinner, Who } from '@/components/admin/crm/bits';
import { CrmListSkeleton } from '@/components/admin/crm/CrmSkeleton';
import { normalizeName } from '@/lib/person-identity';
import { CRM_KINDS, CRM_KIND_LABEL, CRM_STAGE_LABEL, type CrmKind } from '@/lib/crm/stages';
import { cn } from '@/lib/utils';

// /admin/crm/check — "To check" (#1485, mock screens 9 and 12). Notes it would
// not save on its own, and the same person twice. Nothing changes anyone
// until someone on the team chooses.

type InboxItem = { id: string; authorUserId: string; source: string; body: string; reason: 'no_name' | 'newsletter' | 'ai_down' | 'unsure'; detail: string | null; createdAt: string };
type Pair = { why: 'email' | 'phone'; people: Array<Person & { noteCount: number }> };
type Payload = { inbox: InboxItem[]; pairs: Pair[] };

const SOURCE_WORD: Record<string, string> = { typed: 'typed', pasted_chat: 'pasted chat', pasted_email: 'pasted email' };

function PickPerson({ people, onPick, onCancel }: { people: Person[]; onPick: (id: string) => void; onCancel: () => void }) {
  const [query, setQuery] = useState('');
  const matches = useMemo(() => {
    const q = normalizeName(query);
    return (q ? people.filter((p) => normalizeName(`${p.name} ${p.company || ''}`).includes(q)) : people).slice(0, 6);
  }, [people, query]);
  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-tertiary" aria-hidden="true" />
        <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search people" aria-label="Search people" className="h-9 w-full rounded-md border border-stroke-control bg-transparent pl-9 pr-3 text-sm" />
      </div>
      {matches.map((person) => (
        <button key={person.id} type="button" onClick={() => onPick(person.id)} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-bg-hover">
          <Avatar name={person.name} kind={person.kind} size="sm" />
          <span className="flex-1 truncate text-sm">{person.name}</span>
          <span className="truncate text-xs text-content-tertiary">{person.company}</span>
        </button>
      ))}
      <Button size="sm" variant="ghost" className="self-start" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  );
}

function InboxCard({ item, team, people, onDone }: { item: InboxItem; team: Teammate[]; people: Person[]; onDone: () => void }) {
  const [mode, setMode] = useState<'idle' | 'pick' | 'new'>('idle');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CrmKind>('lead');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const act = async (body: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    const response = await crmRequest<BoxResult & { ok?: boolean }>('/api/admin/crm/check', { method: 'POST', body: { id: item.id, ...body } });
    setBusy(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    if (body.action === 'retry' && 'status' in response.data && response.data.status === 'review') {
      setResult('It read it this time, but wants you to choose. Paste it in the box on the CRM page.');
    }
    onDone();
  };

  return (
    <Glass className="p-4">
      <div className="flex flex-wrap items-start gap-3">
        <Who userId={item.authorUserId} team={team} />
        <div className="min-w-0 flex-1">
          <div className="font-mono text-[11px] text-content-tertiary">
            <span className="font-sans">{firstName(team, item.authorUserId)}</span> · {SOURCE_WORD[item.source] || 'typed'} · {shortWhen(item.createdAt)}
          </div>
          <div className="mt-1 line-clamp-4 whitespace-pre-line text-sm text-content-primary">“{item.body}”</div>
          {item.detail ? <div className="mt-1 text-xs text-amber-700 dark:text-amber-300">{item.detail}</div> : null}
        </div>
        {mode === 'idle' ? (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => act({ action: 'ignore' })}>
              Ignore
            </Button>
            {item.reason === 'ai_down' ? (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => act({ action: 'retry' })}>
                {busy ? <Spinner /> : 'Try again'}
              </Button>
            ) : null}
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setMode('new')}>
              <UserPlus /> New person
            </Button>
            <Button size="sm" disabled={busy} onClick={() => setMode('pick')}>
              <User /> Pick a person
            </Button>
          </div>
        ) : null}
      </div>
      {mode === 'pick' ? <PickPerson people={people} onPick={(personId) => act({ action: 'pick', personId })} onCancel={() => setMode('idle')} /> : null}
      {mode === 'new' ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Their name" aria-label="Their name" className="h-9 min-w-[200px] flex-1 rounded-md border border-stroke-control bg-transparent px-3 text-sm" />
          <select aria-label="Kind" value={kind} onChange={(event) => setKind(event.target.value as CrmKind)} className="h-9 rounded-md border border-stroke-control bg-transparent px-2 text-sm">
            {CRM_KINDS.map((k) => (
              <option key={k} value={k}>{CRM_KIND_LABEL[k]}</option>
            ))}
          </select>
          <Button size="sm" className="h-9" disabled={busy || !name.trim()} onClick={() => act({ action: 'new_person', name, kind })}>
            Add
          </Button>
          <Button size="sm" variant="ghost" className="h-9" onClick={() => setMode('idle')}>
            Cancel
          </Button>
        </div>
      ) : null}
      {error ? <p className="mt-2 text-sm text-status-error">{error}</p> : null}
      {result ? <p className="mt-2 text-sm text-content-secondary">{result}</p> : null}
    </Glass>
  );
}

function PairCard({ pair, team, onDone }: { pair: Pair; team: Teammate[]; onDone: () => void }) {
  const [keep, setKeep] = useState(() => (pair.people[0].noteCount >= pair.people[1].noteCount ? pair.people[0].id : pair.people[1].id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kept = pair.people.find((p) => p.id === keep)!;
  const dropped = pair.people.find((p) => p.id !== keep)!;
  const total = pair.people.reduce((sum, p) => sum + p.noteCount, 0);

  const act = async (body: Record<string, unknown>) => {
    setBusy(true);
    const response = await crmRequest('/api/admin/crm/check', { method: 'POST', body });
    setBusy(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    onDone();
  };

  return (
    <Glass className="p-4">
      <div className="text-sm font-semibold">
        These look like the same person <span className="font-normal text-content-tertiary">· same {pair.why === 'email' ? 'email' : 'phone number'}</span>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {pair.people.map((person) => (
          <button
            key={person.id}
            type="button"
            aria-pressed={keep === person.id}
            onClick={() => setKeep(person.id)}
            className={cn('rounded-xl border p-3 text-left', keep === person.id ? 'border-brand bg-brand/10' : 'border-stroke-control hover:bg-bg-hover')}
          >
            <div className="flex items-center gap-2">
              <span className="flex-1 truncate text-sm font-semibold">{person.name}</span>
              {keep === person.id ? <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[11px] font-medium text-brand">Keep this one</span> : null}
            </div>
            <div className="text-xs text-content-tertiary">{[person.company || 'No company', CRM_STAGE_LABEL[person.stage]].join(' · ')}</div>
            <div className="mt-2 flex flex-col gap-0.5 font-mono text-xs text-content-secondary">
              <span>{person.email || 'No email'}</span>
              <span>{person.phone || 'No phone'}</span>
              <span className="font-sans">
                {person.noteCount} note{person.noteCount === 1 ? '' : 's'} · {firstName(team, person.ownerUserId)}
              </span>
            </div>
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="flex-1 text-xs text-content-tertiary">
          All {total} notes move to {kept.name}. {dropped.name} is removed.
        </div>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => act({ action: 'not_same', a: pair.people[0].id, b: pair.people[1].id })}>
          Not the same
        </Button>
        <Button size="sm" disabled={busy} onClick={() => act({ action: 'merge', keepId: kept.id, dropId: dropped.id })}>
          {busy ? <Spinner /> : <Merge />} Merge them
        </Button>
      </div>
      {error ? <p className="mt-2 text-sm text-status-error">{error}</p> : null}
    </Glass>
  );
}

export default function CheckPageClient() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.isLoading);
  const [data, setData] = useState<Payload | null>(null);
  const [ctx, setCtx] = useState<{ team: Teammate[]; people: Person[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [check, overview] = await Promise.all([crmRequest<Payload>('/api/admin/crm/check'), crmRequest<{ team: Teammate[]; people: Person[] }>('/api/admin/crm')]);
    if (!check.ok) {
      if (check.forbidden) router.replace('/dashboard');
      else setError(check.error);
      return;
    }
    setData(check.data);
    if (overview.ok) setCtx({ team: overview.data.team, people: overview.data.people });
  }, [router]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/auth');
      return;
    }
    void load();
  }, [authLoading, user, router, load]);

  if (error) return <Glass className="p-6 text-sm text-status-error" role="alert">{error}</Glass>;
  if (!data || !ctx) return <CrmListSkeleton rows={2} />;
  const waiting = data.inbox.length + data.pairs.length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.02em]">To check</h1>
          <p className="mt-1 max-w-[60ch] text-sm text-content-secondary">Notes it would not save on its own, and people who may be in twice. Nothing here changes anyone until someone chooses.</p>
        </div>
        {waiting ? <span className="rounded-full bg-amber-500/15 px-2.5 py-1 font-mono text-xs text-amber-800 dark:text-amber-200">{waiting} waiting</span> : null}
      </div>
      {data.inbox.map((item) => (
        <InboxCard key={item.id} item={item} team={ctx.team} people={ctx.people} onDone={load} />
      ))}
      {data.pairs.map((pair) => (
        <PairCard key={pair.people.map((p) => p.id).join(':')} pair={pair} team={ctx.team} onDone={load} />
      ))}
      {!waiting ? (
        <Glass className="p-8 text-center text-sm text-content-tertiary">
          Nothing to check. <Link href="/admin/crm" className="font-medium text-content-primary underline-offset-2 hover:underline">Back to the CRM</Link>
        </Glass>
      ) : null}
      <Glass className="flex items-start gap-3 p-4 text-sm">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-content-tertiary" aria-hidden="true" />
        <div>
          <div className="font-medium">Why it holds these back</div>
          <div className="mt-0.5 text-content-secondary">It never merges two people on a name alone, and never makes a person from a note with no name. Anyone on the team can sort these.</div>
        </div>
      </Glass>
    </div>
  );
}
