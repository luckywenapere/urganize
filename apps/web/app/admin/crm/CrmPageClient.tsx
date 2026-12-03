'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth-store';
import { cn } from '@/lib/utils';
import { ToggleGroup } from '@/components/admin/ui';
import { AlarmClock, BadgeCheck, CalendarRange, Download, FlaskConical, MicVocal, Search, Users } from '@/components/icons';
import { CrmBox } from '@/components/admin/crm/CrmBox';
import { crmRequest, type Overview, type Person, type Teammate } from '@/components/admin/crm/api';
import { Avatar, firstName, Glass, GlassHeader, shortWhen, SourceChip, TypeChip, Who } from '@/components/admin/crm/bits';
import { PayingTeams } from '@/components/admin/crm/PayingTeams';
import { FollowupRow } from '@/components/admin/crm/FollowupList';
import { RoundCard, type Currency } from '@/components/admin/crm/RoundCard';
import { StageDialog } from '@/components/admin/crm/StageDialog';
import { CrmHomeSkeleton } from '@/components/admin/crm/CrmSkeleton';
import { normalizeName } from '@/lib/person-identity';
import { CRM_KINDS, CRM_KIND_PLURAL, CRM_STAGE_LABEL, LEAD_TYPES, LEAD_TYPE_LABEL, REASON_STAGES, STAGES_BY_KIND, type CrmKind, type CrmStage, type LeadType } from '@/lib/crm/stages';
import { boardColumns, buildToday, dueLabel, quietDays, shortMoney } from '@/lib/crm/views';

// /admin/crm — the team CRM (#1485, approved mocks docs/mocks/founder-crm).
// The box on top; on a computer the board, Today and what the team just
// added; on a phone three tabs: Today, People, Notes. Access is ADMIN_EMAILS
// on every backing API; a non-admin is sent home. Internal, so no flag.

type KindTab = 'all' | CrmKind;
type PhoneTab = 'today' | 'people' | 'notes';

function useCrmOverview() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.isLoading);
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const response = await crmRequest<Overview>('/api/admin/crm');
    if (!response.ok) {
      if (response.forbidden) router.replace('/dashboard');
      else setError(response.error);
      return;
    }
    setError(null);
    setData(response.data);
  }, [router]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/auth');
      return;
    }
    void load();
  }, [authLoading, user, router, load]);

  return { data, error, reload: load };
}

function TeamStack({ team }: { team: Teammate[] }) {
  const names = team.map((mate) => mate.name.split(' ')[0]);
  const line = names.length <= 1 ? names[0] || '' : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return (
    <div className="mt-1 flex items-center gap-2 text-xs text-content-tertiary">
      <div className="flex -space-x-1">
        {team.slice(0, 5).map((mate) => (
          <Who key={mate.userId} userId={mate.userId} team={team} size="sm" />
        ))}
      </div>
      <span>{line} use this</span>
    </div>
  );
}

function Kpi({ icon: Icon, value, label, tone }: { icon: typeof Search; value: number; label: string; tone?: 'warn' }) {
  return (
    <Glass className="flex items-center gap-3 px-4 py-3">
      <Icon className={cn('h-4 w-4 shrink-0', tone === 'warn' && value ? 'text-status-error' : 'text-content-tertiary')} aria-hidden="true" />
      <div>
        <div className="font-mono text-xl font-semibold tabular-nums text-content-primary">{value}</div>
        <div className="text-xs text-content-tertiary">{label}</div>
      </div>
    </Glass>
  );
}

type TypeFilter = 'all' | LeadType;

const matchesType = (person: Person, type: TypeFilter): boolean => type === 'all' || (person.kind === 'lead' && person.leadType === type);

/** Type chips with counts (approved 3 Dec 2026). Counts leads only; a type nobody has is left out. */
function TypeChips({ people, value, onChange }: { people: Person[]; value: TypeFilter; onChange: (value: TypeFilter) => void }) {
  const counts = new Map<LeadType, number>();
  for (const person of people) if (person.kind === 'lead' && person.leadType) counts.set(person.leadType, (counts.get(person.leadType) || 0) + 1);
  const options: Array<{ value: TypeFilter; label: string; count: number | null }> = [
    { value: 'all', label: 'Every type', count: null },
    ...LEAD_TYPES.filter((type) => counts.get(type) || value === type).map((type) => ({ value: type as TypeFilter, label: LEAD_TYPE_LABEL[type], count: counts.get(type) || 0 })),
  ];
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Type">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors',
            value === option.value ? 'border-brand bg-brand/10 text-content-primary' : 'border-stroke-control bg-bg-surface/60 text-content-secondary backdrop-blur-sm hover:bg-bg-hover'
          )}
        >
          {option.label}
          {option.count !== null ? <span className="font-mono text-[12px] text-content-tertiary">{option.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

function nextLine(person: Person, next: Map<string, { dueOn: string; dueTime: string | null; title: string }>, today: string, currency: Currency, rate: number | null) {
  const quiet = quietDays(person);
  const fu = next.get(person.id);
  if (person.kind === 'investor') {
    return { left: person.amountUsd ? shortMoney(person.amountUsd, currency, rate) : 'No amount', right: fu ? dueLabel(fu, today) : person.closedReason || 'No date', late: Boolean(fu && fu.dueOn < today) };
  }
  if (fu) return { left: null, right: dueLabel(fu, today), late: fu.dueOn < today };
  if (quiet) return { left: null, right: `${quiet} days quiet`, late: true };
  if (person.stage === 'paying' && person.linkedTeamName) return { left: null, right: person.linkedTeamName, late: false };
  return { left: null, right: person.closedReason || 'No date', late: false };
}

function Board({
  people,
  kind,
  next,
  team,
  today,
  currency,
  rate,
  onMove,
}: {
  people: Person[];
  kind: CrmKind;
  next: Map<string, { dueOn: string; dueTime: string | null; title: string }>;
  team: Teammate[];
  today: string;
  currency: Currency;
  rate: number | null;
  onMove: (person: Person, stage: CrmStage) => void;
}) {
  const [over, setOver] = useState<CrmStage | null>(null);
  const columns = boardColumns(people, kind);
  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-2">
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(150px, 1fr))` }}>
      {columns.map((column) => (
        <div
          key={column.stage}
          onDragOver={(event) => {
            event.preventDefault();
            setOver(column.stage);
          }}
          onDragLeave={() => setOver((current) => (current === column.stage ? null : current))}
          onDrop={(event) => {
            event.preventDefault();
            setOver(null);
            const id = event.dataTransfer.getData('text/plain');
            const person = people.find((entry) => entry.id === id);
            if (person && person.stage !== column.stage) onMove(person, column.stage);
          }}
          className={cn('min-w-0 rounded-xl p-1 transition-colors', over === column.stage && 'bg-brand/10 ring-1 ring-brand/40')}
        >
          <div className="mb-2 flex items-center gap-1.5 px-1 text-xs font-semibold text-content-secondary">
            {CRM_STAGE_LABEL[column.stage]}
            <span className="font-mono font-normal text-content-tertiary">{column.people.length}</span>
          </div>
          <div className="flex flex-col gap-2">
            {column.people.map((person) => {
              const line = nextLine(person, next, today, currency, rate);
              return (
                <Link
                  key={person.id}
                  href={`/admin/crm/p/${person.id}`}
                  draggable
                  onDragStart={(event) => event.dataTransfer.setData('text/plain', person.id)}
                  className="block cursor-grab rounded-lg border border-stroke-control bg-bg-surface/70 p-2.5 shadow-sm backdrop-blur-sm transition-colors hover:bg-bg-hover active:cursor-grabbing"
                >
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold text-content-primary">{person.name}</div>
                      <div className="truncate text-[11px] text-content-tertiary">{person.company || person.role || CRM_KIND_PLURAL[person.kind].replace(/s$/, '')}</div>
                    </div>
                    {person.ownerUserId ? <Who userId={person.ownerUserId} team={team} size="xs" /> : null}
                  </div>
                  {person.kind === 'lead' && person.leadType ? <TypeChip type={person.leadType} className="mt-1.5 flex w-fit" /> : null}
                  <div className={cn('mt-1.5 flex items-center justify-between gap-2 font-mono text-[11px]', line.late ? 'text-status-error' : 'text-content-tertiary')}>
                    {line.left ? <span className="text-content-secondary">{line.left}</span> : null}
                    <span className="min-w-0 truncate">{line.right}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
    </div>
  );
}

function PersonRow({ person, team, right, rightTone }: { person: Person; team: Teammate[]; right: string; rightTone?: 'warn' }) {
  return (
    <Link href={`/admin/crm/p/${person.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-bg-hover">
      <Avatar name={person.name} kind={person.kind} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-content-primary">{person.name}</div>
        <div className="truncate text-xs text-content-tertiary">{[person.company, CRM_STAGE_LABEL[person.stage]].filter(Boolean).join(' · ')}</div>
      </div>
      <span className={cn('font-mono text-xs', rightTone === 'warn' ? 'text-status-error' : 'text-content-tertiary')}>{right}</span>
      {person.ownerUserId ? <Who userId={person.ownerUserId} team={team} /> : null}
    </Link>
  );
}

function sinceLabel(iso: string | null): string {
  if (!iso) return 'No notes';
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  return days <= 0 ? 'Today' : `${days} day${days === 1 ? '' : 's'}`;
}

function PeopleList({ people, team, me, initialQuery, showTypes = true }: { people: Person[]; team: Teammate[]; me: string; initialQuery: string; showTypes?: boolean }) {
  const [query, setQuery] = useState(initialQuery);
  const [kind, setKind] = useState<'all' | CrmKind>('all');
  const [stage, setStage] = useState<'any' | CrmStage>('any');
  const [owner, setOwner] = useState<'anyone' | string>('anyone');
  const [type, setType] = useState<TypeFilter>('all');
  useEffect(() => setQuery(initialQuery), [initialQuery]);

  const filtered = useMemo(() => {
    const q = normalizeName(query);
    return people.filter((person) => {
      if (kind !== 'all' && person.kind !== kind) return false;
      if (stage !== 'any' && person.stage !== stage) return false;
      if (owner !== 'anyone' && person.ownerUserId !== owner) return false;
      if (!matchesType(person, type)) return false;
      if (!q) return true;
      return [person.name, person.company, person.email, person.role, person.city, person.summary].some((value) => normalizeName(value || '').includes(q));
    });
  }, [people, query, kind, stage, owner, type]);

  const quiet = filtered.filter((person) => quietDays(person) !== null).sort((a, b) => (quietDays(b) || 0) - (quietDays(a) || 0));
  const rest = filtered.filter((person) => quietDays(person) === null);
  const stages = kind === 'all' ? Array.from(new Set(CRM_KINDS.flatMap((k) => STAGES_BY_KIND[k]))) : STAGES_BY_KIND[kind];
  const select = 'h-8 rounded-full border border-stroke-control bg-bg-surface/60 px-3 text-xs font-medium text-content-secondary';

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-tertiary" aria-hidden="true" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search people, companies, notes"
          aria-label="Search people"
          className="h-10 w-full rounded-md border border-stroke-control bg-bg-surface/60 pl-9 pr-3 text-sm outline-none backdrop-blur-sm focus:border-brand"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <select aria-label="Kind" value={kind} onChange={(event) => { setKind(event.target.value as 'all' | CrmKind); setStage('any'); setType('all'); }} className={select}>
          <option value="all">Every kind</option>
          {CRM_KINDS.map((k) => (
            <option key={k} value={k}>{CRM_KIND_PLURAL[k]}</option>
          ))}
        </select>
        <select aria-label="Stage" value={stage} onChange={(event) => setStage(event.target.value as 'any' | CrmStage)} className={select}>
          <option value="any">Any stage</option>
          {stages.map((s) => (
            <option key={s} value={s}>{CRM_STAGE_LABEL[s]}</option>
          ))}
        </select>
        <select aria-label="Looked after by" value={owner} onChange={(event) => setOwner(event.target.value)} className={select}>
          <option value="anyone">Anyone</option>
          {team.map((mate) => (
            <option key={mate.userId} value={mate.userId}>{mate.userId === me ? 'Me' : mate.name}</option>
          ))}
        </select>
      </div>
      {showTypes && (kind === 'all' || kind === 'lead') ? <TypeChips people={people} value={type} onChange={setType} /> : null}
      {quiet.length ? (
        <>
          <div className="mt-1 flex items-baseline justify-between px-1 text-xs">
            <span className="font-semibold text-status-error">Going quiet</span>
            <span className="text-content-tertiary">No note in 14 days</span>
          </div>
          <Glass className="divide-y divide-stroke-subtle overflow-hidden">
            {quiet.map((person) => (
              <PersonRow key={person.id} person={person} team={team} right={`${quietDays(person)} days`} rightTone="warn" />
            ))}
          </Glass>
        </>
      ) : null}
      <div className="mt-1 px-1 text-xs font-semibold text-content-secondary">
        {quiet.length ? 'Everyone else' : 'Everyone'} <span className="font-mono font-normal text-content-tertiary">· {rest.length}</span>
      </div>
      {rest.length ? (
        <Glass className="divide-y divide-stroke-subtle overflow-hidden">
          {rest.map((person) => (
            <PersonRow key={person.id} person={person} team={team} right={sinceLabel(person.lastNoteAt)} />
          ))}
        </Glass>
      ) : (
        <Glass className="p-6 text-center text-sm text-content-tertiary">{people.length ? 'Nobody matches that.' : 'Nobody yet. Write a note about someone you met and they appear here.'}</Glass>
      )}
    </div>
  );
}

function TodayPanel({ data, onChanged, names }: { data: Overview; onChanged: () => void; names: Map<string, string> }) {
  const { mine, team } = buildToday(data.followups, data.me, data.today);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between px-1 text-xs font-semibold text-content-secondary">
        <span>Yours</span>
        <span className="font-mono font-normal text-content-tertiary">{mine.length}</span>
      </div>
      <Glass className="divide-y divide-stroke-subtle overflow-hidden">
        {mine.length ? (
          mine.map((row) => <FollowupRow key={row.id} followup={row} personName={names.get(row.personId)} team={data.team} me={data.me} today={data.today} showWho={false} onChanged={onChanged} />)
        ) : (
          <div className="px-4 py-5 text-sm text-content-tertiary">Nothing due for you today.</div>
        )}
      </Glass>
      {team.length ? (
        <>
          <div className="mt-1 flex items-baseline justify-between px-1 text-xs font-semibold text-content-secondary">
            <span>The team</span>
            <span className="font-mono font-normal text-content-tertiary">{team.length}</span>
          </div>
          <Glass className="divide-y divide-stroke-subtle overflow-hidden">
            {team.map((row) => (
              <FollowupRow key={row.id} followup={row} personName={names.get(row.personId)} team={data.team} me={data.me} today={data.today} onChanged={onChanged} />
            ))}
          </Glass>
        </>
      ) : null}
    </div>
  );
}

// People who came in by themselves (waitlist, feedback form, the app) in the
// last 7 days and nobody looks after yet (mock crm-founder-view screen 3).
function ArrivedPanel({ people, today }: { people: Person[]; today: string }) {
  const since = Date.parse(`${today}T00:00:00+01:00`) - 6 * 86_400_000;
  const arrived = people
    .filter((person) => person.ownerUserId === null && person.stage === 'new' && Date.parse(person.createdAt) >= since)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (!arrived.length) return null;
  return (
    <Glass className="overflow-hidden">
      <GlassHeader title="Arrived" hint="Last 7 days, nobody on them yet" />
      <div className="divide-y divide-stroke-subtle">
        {arrived.slice(0, 6).map((person) => (
          <Link key={person.id} href={`/admin/crm/p/${person.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-bg-hover">
            <Avatar name={person.name} kind={person.kind} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-content-primary">{person.name}</div>
              <div className="text-xs text-content-tertiary">{shortWhen(person.createdAt)}</div>
            </div>
            {person.source ? <SourceChip source={person.source} /> : null}
          </Link>
        ))}
        {arrived.length > 6 ? <div className="px-4 py-2 text-xs text-content-tertiary">And {arrived.length - 6} more in People.</div> : null}
      </div>
    </Glass>
  );
}

function RecentPanel({ data, onChanged }: { data: Overview; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const undo = async (id: string) => {
    setBusy(id);
    await crmRequest(`/api/admin/crm/saves/${id}/undo`, { method: 'POST' });
    setBusy(null);
    onChanged();
  };
  if (!data.recent.length) return <div className="px-4 py-5 text-sm text-content-tertiary">Nothing yet. What anyone saves shows here, with Undo.</div>;
  const sourceWord: Record<string, string> = { typed: 'Note', pasted_chat: 'Pasted chat', pasted_email: 'Pasted email' };
  return (
    <div className="divide-y divide-stroke-subtle">
      {data.recent.map((save) => (
        <div key={save.id} className="flex items-center gap-3 px-4 py-3">
          <Who userId={save.authorUserId} team={data.team} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-content-primary">
              {save.people.length ? (
                <Link href={`/admin/crm/p/${save.people[0].id}`} className="hover:underline">
                  {save.people.map((person) => person.name).join(', ')}
                </Link>
              ) : (
                save.headline
              )}
            </div>
            <div className="truncate text-xs text-content-tertiary">
              {firstName(data.team, save.authorUserId)} · {sourceWord[save.source] || 'Note'}, {save.headline.toLowerCase()}
            </div>
          </div>
          <div className="flex flex-col items-end gap-0.5">
            <span className="font-mono text-[11px] text-content-tertiary">{shortWhen(save.createdAt)}</span>
            <button type="button" onClick={() => undo(save.id)} disabled={busy === save.id} className="text-[11px] font-medium text-content-tertiary hover:text-content-primary">
              {busy === save.id ? 'Undoing' : 'Undo'}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function CrmPageClient() {
  const { data, error, reload } = useCrmOverview();
  const [kindTab, setKindTab] = useState<KindTab>('lead');
  const [mineOnly, setMineOnly] = useState(false);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [view, setView] = useState<'board' | 'list' | 'paying'>('board');
  const [phoneTab, setPhoneTab] = useState<PhoneTab>('today');
  const [query, setQuery] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [closing, setClosing] = useState<{ person: Person; stage: 'lost' | 'passed' } | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  const names = useMemo(() => new Map((data?.people || []).map((person) => [person.id, person.name])), [data]);
  const next = useMemo(() => {
    const map = new Map<string, { dueOn: string; dueTime: string | null; title: string }>();
    for (const row of data?.followups || []) if (!map.has(row.personId)) map.set(row.personId, row);
    return map;
  }, [data]);

  if (error && !data) {
    return (
      <Glass className="p-6 text-sm text-status-error" role="alert">
        {error}
      </Glass>
    );
  }
  if (!data) return <CrmHomeSkeleton />;

  const visible = data.people.filter(
    (person) => (!mineOnly || person.ownerUserId === data.me) && (kindTab === 'all' || person.kind === kindTab) && (kindTab !== 'lead' || matchesType(person, typeFilter))
  );
  const searched = query.trim() ? visible.filter((person) => [person.name, person.company, person.email].some((v) => normalizeName(v || '').includes(normalizeName(query)))) : visible;
  const today = buildToday(data.followups, data.me, data.today);
  const late = data.followups.filter((row) => row.dueOn < data.today).length;
  // The tiles split who we sell to first (managers and labels) from artists. Open leads only.
  const openLeads = data.people.filter((person) => person.kind === 'lead' && person.stage !== 'lost');
  const managersAndLabels = openLeads.filter((person) => person.leadType === 'manager' || person.leadType === 'label').length;
  const artists = openLeads.filter((person) => person.leadType === 'artist').length;
  const onTrial = openLeads.filter((person) => person.stage === 'trial').length;
  const paying = openLeads.filter((person) => person.stage === 'paying').length;

  const move = async (person: Person, stage: CrmStage) => {
    if (REASON_STAGES.has(stage)) {
      setClosing({ person, stage: stage as 'lost' | 'passed' });
      return;
    }
    setMoveError(null);
    const response = await crmRequest(`/api/admin/crm/people/${person.id}`, { method: 'PATCH', body: { stage } });
    if (!response.ok) setMoveError(response.error);
    void reload();
  };

  const kindTabs: Array<{ value: KindTab; label: string }> = [{ value: 'all', label: 'All' }, ...CRM_KINDS.map((k) => ({ value: k as KindTab, label: CRM_KIND_PLURAL[k] }))];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.02em] text-content-primary">CRM</h1>
          <TeamStack team={data.team} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data.toCheck ? (
            <Link href="/admin/crm/check" className="inline-flex h-9 items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 text-sm font-medium text-amber-800 dark:text-amber-200">
              To check <span className="font-mono">{data.toCheck}</span>
            </Link>
          ) : null}
          <Link href="/admin/crm/week" className="inline-flex h-9 items-center gap-2 rounded-md border border-stroke-control bg-bg-surface/60 px-3 text-sm font-medium backdrop-blur-sm hover:bg-bg-hover">
            <CalendarRange className="h-4 w-4" aria-hidden="true" />
            This week
          </Link>
          <Link href="/admin/crm/settings" className="inline-flex h-9 items-center gap-2 rounded-md border border-stroke-control bg-bg-surface/60 px-3 text-sm font-medium backdrop-blur-sm hover:bg-bg-hover">
            <Download className="h-4 w-4" aria-hidden="true" />
            Bring in, take out
          </Link>
          <div className="relative hidden lg:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-tertiary" aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search people and notes"
              aria-label="Search people"
              className="h-9 w-[240px] rounded-md border border-stroke-control bg-bg-surface/60 pl-9 pr-3 text-sm outline-none backdrop-blur-sm focus:border-brand"
            />
          </div>
        </div>
      </div>

      <CrmBox me={data.me} team={data.team} today={data.today} onChanged={reload} />

      {moveError ? (
        <div role="alert" className="rounded-xl border border-status-error/30 bg-status-error/10 px-3 py-2 text-sm text-status-error">
          {moveError}
        </div>
      ) : null}

      {/* Phone: three tabs. */}
      <div className="lg:hidden">
        <ToggleGroup<PhoneTab>
          label="CRM view"
          value={phoneTab}
          onValueChange={setPhoneTab}
          options={[
            { value: 'today', label: `Today${today.mine.length + today.team.length ? ` ${today.mine.length + today.team.length}` : ''}` },
            { value: 'people', label: 'People' },
            { value: 'notes', label: 'Notes' },
          ]}
        />
        <div className="mt-4">
          {phoneTab === 'today' ? (
            <div className="flex flex-col gap-4">
              <TodayPanel data={data} onChanged={reload} names={names} />
              <ArrivedPanel people={data.people} today={data.today} />
            </div>
          ) : null}
          {phoneTab === 'people' ? <PeopleList people={data.people} team={data.team} me={data.me} initialQuery="" /> : null}
          {phoneTab === 'notes' ? (
            <Glass className="overflow-hidden">
              <GlassHeader title="Just added" hint="By the team" />
              <RecentPanel data={data} onChanged={reload} />
            </Glass>
          ) : null}
        </div>
      </div>

      {/* Computer: tiles, the board or list, and Today with Just added. */}
      <div className="hidden flex-col gap-5 lg:flex">
        <div className="grid grid-cols-5 gap-3">
          <Kpi icon={Users} value={managersAndLabels} label="Managers and labels" />
          <Kpi icon={MicVocal} value={artists} label="Artists" />
          <Kpi icon={FlaskConical} value={onTrial} label="On a trial" />
          <Kpi icon={BadgeCheck} value={paying} label="Paying" />
          <Kpi icon={AlarmClock} value={late} label="Late" tone="warn" />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_340px] gap-5">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <ToggleGroup<KindTab> label="Kind" value={kindTab} onValueChange={setKindTab} options={kindTabs} className="min-w-[340px]" />
              <ToggleGroup<'everyone' | 'mine'>
                label="Whose"
                value={mineOnly ? 'mine' : 'everyone'}
                onValueChange={(value) => setMineOnly(value === 'mine')}
                options={[
                  { value: 'everyone', label: 'Everyone' },
                  { value: 'mine', label: 'Mine' },
                ]}
                className="w-40"
              />
              {kindTab !== 'all' ? (
                <ToggleGroup<'board' | 'list' | 'paying'>
                  label="Show as"
                  value={kindTab === 'lead' ? view : view === 'paying' ? 'board' : view}
                  onValueChange={setView}
                  options={[
                    { value: 'board', label: 'Board' },
                    { value: 'list', label: 'List' },
                    ...(kindTab === 'lead' ? [{ value: 'paying' as const, label: 'Paying teams' }] : []),
                  ]}
                  className={cn('ml-auto', kindTab === 'lead' ? 'w-[300px] whitespace-nowrap' : 'w-36')}
                />
              ) : null}
            </div>
            {kindTab === 'lead' && view !== 'paying' ? <TypeChips people={data.people.filter((person) => !mineOnly || person.ownerUserId === data.me)} value={typeFilter} onChange={setTypeFilter} /> : null}
            {kindTab === 'investor' ? (
              <RoundCard
                round={data.round}
                people={data.people}
                ngnPerUsd={data.ngnPerUsd}
                rateUpdatedAt={data.rateUpdatedAt}
                currency={currency}
                onCurrency={setCurrency}
                onSaved={reload}
              />
            ) : null}
            {kindTab === 'lead' && view === 'paying' ? (
              <PayingTeams />
            ) : kindTab === 'all' || view === 'list' ? (
              <PeopleList people={searched} team={data.team} me={data.me} initialQuery="" showTypes={false} />
            ) : (
              <>
                <Board people={searched} kind={kindTab} next={next} team={data.team} today={data.today} currency={currency} rate={data.ngnPerUsd} onMove={move} />
                <p className="text-xs text-content-tertiary">
                  Drag a card to change its stage. {kindTab === 'lead' ? 'A lead whose team starts a trial or pays moves by itself.' : `${CRM_KIND_PLURAL[kindTab]} have their own stages.`}
                </p>
              </>
            )}
          </div>
          <div className="flex flex-col gap-4">
            <Glass className="overflow-hidden">
              <GlassHeader title="Today" hint="Yours first" />
              <div className="divide-y divide-stroke-subtle">
                {[...today.mine, ...today.team].length ? (
                  [...today.mine, ...today.team].slice(0, 8).map((row) => (
                    <FollowupRow key={row.id} followup={row} personName={names.get(row.personId)} team={data.team} me={data.me} today={data.today} onChanged={reload} />
                  ))
                ) : (
                  <div className="px-4 py-5 text-sm text-content-tertiary">Nothing due today.</div>
                )}
              </div>
            </Glass>
            <ArrivedPanel people={data.people} today={data.today} />
            <Glass className="overflow-hidden">
              <GlassHeader
                title="Just added"
                hint="By the team"
                action={
                  data.toCheck ? (
                    <Link href="/admin/crm/check" className="rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] text-amber-800 dark:text-amber-200">
                      {data.toCheck} to check
                    </Link>
                  ) : null
                }
              />
              <RecentPanel data={data} onChanged={reload} />
            </Glass>
          </div>
        </div>
      </div>

      {closing ? (
        <StageDialog
          personId={closing.person.id}
          name={closing.person.name}
          stage={closing.stage}
          onClose={() => setClosing(null)}
          onMoved={() => {
            setClosing(null);
            void reload();
          }}
        />
      ) : null}
    </div>
  );
}

