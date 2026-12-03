'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth-store';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/admin/Sheet';
import {
  Building2,
  ClipboardPaste,
  Mail,
  MapPin,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Sparkles,
  Trash2,
  Handshake,
  UserRoundCheck,
  Shapes,
  Briefcase,
  Disc3,
  MicVocal,
  Truck,
  CircleDashed,
  Compass,
  Copy,
  RefreshCw,
  ListOrdered,
  MessageSquareText,
  TriangleAlert,
  CalendarPlus,
  ChevronRight,
} from '@/components/icons';
import { crmRequest, type Followup, type Note, type Person, type TeamHealthRow, type Teammate } from '@/components/admin/crm/api';
import { Avatar, firstName, Glass, GlassHeader, HealthBadge, KindBadge, SourceChip, Spinner, TypeChip, Who } from '@/components/admin/crm/bits';
import { FollowupRow } from '@/components/admin/crm/FollowupList';
import { StageDialog } from '@/components/admin/crm/StageDialog';
import { CrmPersonSkeleton } from '@/components/admin/crm/CrmSkeleton';
import { CRM_KINDS, CRM_KIND_LABEL, CRM_SOURCES, CRM_SOURCE_LABEL, CRM_STAGE_LABEL, LEAD_TYPES, LEAD_TYPE_LABEL, REASON_STAGES, STAGES_BY_KIND, type CrmKind, type CrmSource, type CrmStage, type LeadType } from '@/lib/crm/stages';
import { addDays, shortMoney } from '@/lib/crm/views';

// /admin/crm/p/[personId] — one person (#1485, mock screen 8): where things
// stand, the next step, their whole history with who wrote each note, their
// details, and their team in the app once they sign up.

type PersonPayload = {
  person: Person;
  summary: string | null;
  noteCount: number;
  notes: Note[];
  followups: Followup[];
  colleagues: Array<{ id: string; name: string; role: string | null; stage: CrmStage; kind: CrmKind }>;
  introducedBy: { id: string; name: string } | null;
  introduced: Array<{ id: string; name: string; stage: CrmStage; kind: CrmKind }>;
  health: TeamHealthRow | null;
};

type OverviewLite = { me: string; team: Teammate[]; today: string };

const SOURCE_ICON: Record<string, typeof Pencil> = {
  typed: Pencil,
  pasted_chat: ClipboardPaste,
  pasted_email: ClipboardPaste,
  app: Sparkles,
  import: Plus,
  stage: UserRoundCheck,
  waitlist: ListOrdered,
  feedback: MessageSquareText,
  draft: Copy,
};

const SOURCE_SUFFIX: Record<string, string> = {
  pasted_chat: ' (pasted chat)',
  pasted_email: ' (pasted email)',
  import: ' (from a list)',
};

const NO_AUTHOR: Record<string, string> = {
  waitlist: 'from the waitlist',
  feedback: 'from the feedback form',
};

function noteDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });
}

const TEAM_STATE: Record<string, string> = {
  paid: 'Paying',
  trial: 'On a trial',
  grace: 'Trial just ended',
  comped: 'Free access from us',
  read_only: 'Paid before, now lapsed',
  walled: 'Signed up, no trial or plan',
};

function EditSheet({ person, team, me, onClose, onSaved }: { person: Person; team: Teammate[]; me: string; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: person.name,
    kind: person.kind,
    leadType: (person.leadType || '') as LeadType | '',
    company: person.company || '',
    role: person.role || '',
    email: person.email || '',
    phone: person.phone || '',
    city: person.city || '',
    metAt: person.metAt || '',
    amountUsd: person.amountUsd ? String(person.amountUsd) : '',
    ownerUserId: person.ownerUserId || '',
    source: (person.source || '') as CrmSource | '',
    introducedByPersonId: person.introducedByPersonId || '',
  });
  const [names, setNames] = useState<Array<{ id: string; name: string }> | null>(null);
  useEffect(() => {
    void crmRequest<{ people: Array<{ id: string; name: string }> }>('/api/admin/crm/people/names').then((response) => {
      if (response.ok) setNames(response.data.people.filter((row) => row.id !== person.id));
    });
  }, [person.id]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [key]: event.target.value }));

  const save = async () => {
    setBusy(true);
    setError(null);
    const response = await crmRequest(`/api/admin/crm/people/${person.id}`, {
      method: 'PATCH',
      body: {
        ...form,
        leadType: form.kind === 'lead' ? form.leadType || null : undefined,
        // Nobody looks after someone added from the app until a person picks themselves.
        ownerUserId: form.ownerUserId || undefined,
        source: form.source || null,
        introducedByPersonId: form.introducedByPersonId || null,
        amountUsd: form.kind === 'investor' && form.amountUsd ? Number(form.amountUsd.replace(/[^0-9.]/g, '')) : null,
      },
    });
    setBusy(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    onSaved();
  };

  const input = 'h-10 w-full rounded-md border border-stroke-control bg-transparent px-3 text-sm outline-none focus:border-brand';
  const row = (label: string, node: React.ReactNode, id: string) => (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-content-primary">
        {label}
      </label>
      {node}
    </div>
  );

  return (
    <Sheet title="Edit details" onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-2">
        {row('Name', <input id="crm-e-name" value={form.name} onChange={set('name')} className={input} />, 'crm-e-name')}
        {row(
          'Kind',
          <select id="crm-e-kind" value={form.kind} onChange={set('kind')} className={input}>
            {CRM_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {CRM_KIND_LABEL[kind]}
              </option>
            ))}
          </select>,
          'crm-e-kind'
        )}
        {form.kind === 'lead'
          ? row(
              'Type',
              <select id="crm-e-type" value={form.leadType} onChange={set('leadType')} className={input}>
                <option value="">Not set</option>
                {LEAD_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {LEAD_TYPE_LABEL[type]}
                  </option>
                ))}
              </select>,
              'crm-e-type'
            )
          : null}
        {row('Company', <input id="crm-e-company" value={form.company} onChange={set('company')} className={input} />, 'crm-e-company')}
        {row('Role', <input id="crm-e-role" value={form.role} onChange={set('role')} className={input} />, 'crm-e-role')}
        {row('Email', <input id="crm-e-email" type="email" value={form.email} onChange={set('email')} className={input} />, 'crm-e-email')}
        {row('Phone', <input id="crm-e-phone" inputMode="tel" value={form.phone} onChange={set('phone')} className={cn(input, 'font-mono')} />, 'crm-e-phone')}
        {row('City', <input id="crm-e-city" value={form.city} onChange={set('city')} className={input} />, 'crm-e-city')}
        {row('Where you met', <input id="crm-e-met" value={form.metAt} onChange={set('metAt')} className={input} />, 'crm-e-met')}
        {row(
          'Came from',
          <select id="crm-e-source" value={form.source} onChange={set('source')} className={input}>
            <option value="">Not set</option>
            {CRM_SOURCES.map((source) => (
              <option key={source} value={source}>
                {CRM_SOURCE_LABEL[source]}
              </option>
            ))}
          </select>,
          'crm-e-source'
        )}
        {row(
          'Introduced by',
          <select id="crm-e-intro" value={form.introducedByPersonId} onChange={set('introducedByPersonId')} className={input} disabled={!names}>
            <option value="">Nobody</option>
            {(names || (person.introducedByPersonId ? [{ id: person.introducedByPersonId, name: '…' }] : [])).map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>,
          'crm-e-intro'
        )}
        {form.kind === 'investor'
          ? row('Amount, in dollars', <input id="crm-e-amount" inputMode="numeric" value={form.amountUsd} onChange={set('amountUsd')} className={cn(input, 'font-mono')} />, 'crm-e-amount')
          : null}
        {row(
          'Looked after by',
          <select id="crm-e-owner" value={form.ownerUserId} onChange={set('ownerUserId')} className={input}>
            {!person.ownerUserId ? <option value="">Nobody yet</option> : null}
            {team.map((mate) => (
              <option key={mate.userId} value={mate.userId}>
                {mate.userId === me ? `${mate.name} (you)` : mate.name}
              </option>
            ))}
          </select>,
          'crm-e-owner'
        )}
      </div>
      {form.kind !== person.kind ? (
        <p className="mt-3 text-xs text-content-tertiary">Changing the kind keeps the stage if the new kind has it, otherwise they start at New.</p>
      ) : null}
      {error ? <p className="mt-3 text-sm text-status-error">{error}</p> : null}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save} disabled={busy}>
          {busy ? <Spinner /> : 'Save'}
        </Button>
      </div>
    </Sheet>
  );
}

const TYPE_OPTIONS: Array<{ type: LeadType; icon: typeof Mail; hint: string }> = [
  { type: 'manager', icon: Briefcase, hint: 'Runs one or more artists' },
  { type: 'label', icon: Disc3, hint: 'A record label, any size' },
  { type: 'artist', icon: MicVocal, hint: 'Runs their own career' },
  { type: 'distributor', icon: Truck, hint: 'Delivers music to stores' },
  { type: 'other', icon: CircleDashed, hint: 'Anyone else' },
];

/** One tap to say what a lead is (approved 3 Dec 2026, screen 7). */
function DraftSheet({ person, onClose, onDrafted }: { person: Person; onClose: () => void; onDrafted: () => void }) {
  const [channel, setChannel] = useState<'whatsapp' | 'email'>('whatsapp');
  const [message, setMessage] = useState<string | null>(null);
  const [noteCount, setNoteCount] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const write = useCallback(
    async (next: 'whatsapp' | 'email') => {
      setBusy(true);
      setError(null);
      setCopied(false);
      const response = await crmRequest<{ message: string; noteCount: number }>(`/api/admin/crm/people/${person.id}/draft`, { method: 'POST', body: { channel: next } });
      setBusy(false);
      if (!response.ok) {
        setError(response.error);
        return;
      }
      setMessage(response.data.message);
      setNoteCount(response.data.noteCount);
      onDrafted();
    },
    [person.id, onDrafted]
  );

  useEffect(() => {
    void write('whatsapp');
  }, [write]);

  const pick = (next: 'whatsapp' | 'email') => {
    if (next === channel || busy) return;
    setChannel(next);
    void write(next);
  };

  const copy = async () => {
    if (!message) return;
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
    } catch {
      setError('Could not copy. Select the text and copy it yourself.');
    }
  };

  return (
    <Sheet title={`Follow-up for ${person.name.split(' ')[0]}`} onClose={onClose}>
      <div className="flex gap-2" role="radiogroup" aria-label="Where you will send it">
        {(['whatsapp', 'email'] as const).map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={channel === option}
            onClick={() => pick(option)}
            className={cn(
              'inline-flex h-10 items-center rounded-md border px-4 text-sm font-medium transition-colors',
              channel === option ? 'border-brand bg-brand/10 text-content-primary' : 'border-stroke-control text-content-secondary hover:bg-bg-hover'
            )}
          >
            {option === 'whatsapp' ? 'WhatsApp' : 'Email'}
          </button>
        ))}
      </div>
      <div className="mt-4 min-h-[132px] rounded-xl border border-stroke-control bg-bg-surface/50 p-3.5 text-[15px] leading-relaxed text-content-primary" aria-live="polite" aria-busy={busy}>
        {busy ? (
          <span className="flex items-center gap-2 text-sm text-content-tertiary">
            <Spinner /> Writing from their notes…
          </span>
        ) : error ? (
          <span className="flex items-start gap-2 text-sm text-content-secondary">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-status-error" aria-hidden="true" />
            {error}
          </span>
        ) : (
          <p className="whitespace-pre-line">{message}</p>
        )}
      </div>
      {message && !busy && !error ? (
        <p className="mt-2 text-xs text-content-tertiary">From {noteCount} {noteCount === 1 ? 'note' : 'notes'}. Check it before you send.</p>
      ) : null}
      <div className="mt-5 flex gap-2">
        <Button variant="outline" className="h-11 flex-1" onClick={() => write(channel)} disabled={busy}>
          <RefreshCw /> {error ? 'Try again' : 'Write it again'}
        </Button>
        <Button className="h-11 flex-1" onClick={copy} disabled={busy || !message || Boolean(error)}>
          <Copy /> {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <p className="mt-2 text-center text-xs text-content-tertiary">Nothing is sent. A note says you drafted it.</p>
    </Sheet>
  );
}

function TypeSheet({ person, onClose, onSaved }: { person: Person; onClose: () => void; onSaved: () => void }) {
  const [picked, setPicked] = useState<LeadType | null>(person.leadType);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (!picked) return;
    setBusy(true);
    setError(null);
    const response = await crmRequest(`/api/admin/crm/people/${person.id}`, { method: 'PATCH', body: { leadType: picked } });
    setBusy(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    onSaved();
  };
  return (
    <Sheet title="Change type" onClose={onClose}>
      <p className="-mt-2 mb-4 text-sm text-content-tertiary">{person.name}</p>
      <div className="flex flex-col gap-2" role="radiogroup" aria-label="Type">
        {TYPE_OPTIONS.map(({ type, icon: Icon, hint }) => {
          const on = picked === type;
          return (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPicked(type)}
              className={cn(
                'flex min-h-[52px] items-center gap-3 rounded-xl border p-3 text-left transition-colors',
                on ? 'border-brand bg-brand/10 ring-1 ring-brand' : 'border-stroke-control bg-bg-surface/50 hover:bg-bg-hover'
              )}
            >
              <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', on ? 'bg-brand text-content-inverse' : 'bg-bg-hover text-content-secondary')}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-content-primary">{LEAD_TYPE_LABEL[type]}</span>
                <span className="block text-xs text-content-tertiary">{hint}</span>
              </span>
              <span className={cn('grid h-[18px] w-[18px] place-items-center rounded-full border', on ? 'border-brand' : 'border-stroke-strong')}>
                {on ? <span className="h-2.5 w-2.5 rounded-full bg-brand" /> : null}
              </span>
            </button>
          );
        })}
      </div>
      {error ? <p className="mt-3 text-sm text-status-error">{error}</p> : null}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save} disabled={busy || !picked || picked === person.leadType}>
          {busy ? <Spinner /> : 'Save'}
        </Button>
      </div>
    </Sheet>
  );
}

function RemoveSheet({ person, onClose, onRemoved }: { person: Person; onClose: () => void; onRemoved: () => void }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remove = async () => {
    setBusy(true);
    const response = await crmRequest(`/api/admin/crm/people/${person.id}`, { method: 'DELETE', body: { confirmName: typed } });
    setBusy(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    onRemoved();
  };
  return (
    <Sheet title={`Remove ${person.name}?`} onClose={onClose}>
      <p className="-mt-2 text-sm text-content-secondary">
        This deletes {person.name.split(' ')[0]} and every note about them, for good. Use it when someone asks us to forget them. It cannot be undone.
      </p>
      <label htmlFor="crm-remove" className="mb-1.5 mt-5 block text-sm font-medium">
        Type {person.name} to confirm
      </label>
      <input id="crm-remove" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" className="h-10 w-full rounded-md border border-stroke-control bg-transparent px-3 text-sm" />
      {error ? <p className="mt-3 text-sm text-status-error">{error}</p> : null}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="destructive" onClick={remove} disabled={busy || typed.trim().toLowerCase() !== person.name.trim().toLowerCase()}>
          {busy ? <Spinner /> : 'Remove for good'}
        </Button>
      </div>
    </Sheet>
  );
}

const noop = () => {};

function introducedLine(rows: Array<{ stage: CrmStage }>): string {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(CRM_STAGE_LABEL[row.stage].toLowerCase(), (counts.get(CRM_STAGE_LABEL[row.stage].toLowerCase()) || 0) + 1);
  return [...counts.entries()].map(([stage, count]) => `${count} ${stage}`).join(', ');
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });

function activeLine(days: number | null): string {
  if (days === null) return 'Never';
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${days} days`;
}

function HealthCard({ health, onFollowup }: { health: TeamHealthRow; onFollowup: () => void }) {
  const { quietDays, level, why } = health.health;
  const stats: Array<[string, string, boolean]> = [
    [activeLine(quietDays), 'Last active', quietDays === null || quietDays > 7],
    [String(health.releasesThisMonth), 'Releases this month', health.releasesThisMonth === 0 && level !== 'healthy'],
    [health.renewsAt ? shortDate(health.renewsAt) : 'Not set', 'Renews', false],
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate font-medium text-content-primary">{health.teamName || 'Their team'}</div>
          <div className="text-xs text-content-tertiary">{health.planLabel ? `${health.planLabel} plan` : 'Paying'}</div>
        </div>
        <HealthBadge level={level} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {stats.map(([value, label, warn]) => (
          <div key={label} className="rounded-lg border border-stroke-control bg-bg-surface/50 p-2.5">
            <div className={cn('font-mono text-[14px] font-medium', warn ? 'text-amber-700 dark:text-amber-300' : 'text-content-primary')}>{value}</div>
            <div className="mt-0.5 text-[11px] leading-tight text-content-tertiary">{label}</div>
          </div>
        ))}
      </div>
      {why ? (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
          <div>
            <div className="font-medium text-content-primary">{why}</div>
            <div className="text-xs text-content-secondary">Check in with them before they stop paying.</div>
          </div>
        </div>
      ) : null}
      {level !== 'healthy' ? (
        <Button variant="outline" className="h-10 w-full" onClick={onFollowup}>
          <CalendarPlus /> Add a follow-up
        </Button>
      ) : null}
    </div>
  );
}

export default function PersonPageClient({ personId }: { personId: string }) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.isLoading);
  const [data, setData] = useState<PersonPayload | null>(null);
  const [ctx, setCtx] = useState<OverviewLite | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [typing, setTyping] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [closing, setClosing] = useState<'lost' | 'passed' | null>(null);
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);
  const [nextTitle, setNextTitle] = useState('');
  const [nextDay, setNextDay] = useState('');
  const [busy, setBusy] = useState(false);
  const [rate, setRate] = useState<number | null>(null);

  const load = useCallback(async () => {
    const [person, overview] = await Promise.all([
      crmRequest<PersonPayload>(`/api/admin/crm/people/${personId}`),
      crmRequest<OverviewLite & { ngnPerUsd: number | null }>('/api/admin/crm'),
    ]);
    if (!person.ok) {
      if (person.forbidden) router.replace('/dashboard');
      else setError(person.error);
      return;
    }
    setData(person.data);
    if (overview.ok) {
      setCtx({ me: overview.data.me, team: overview.data.team, today: overview.data.today });
      setRate(overview.data.ngnPerUsd);
    }
  }, [personId, router]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/auth');
      return;
    }
    void load();
  }, [authLoading, user, router, load]);

  if (error) {
    return (
      <Glass className="p-6 text-sm" role="alert">
        <p className="text-status-error">{error}</p>
        <Link href="/admin/crm" className="mt-3 inline-block font-medium underline">
          Back to the CRM
        </Link>
      </Glass>
    );
  }
  if (!data || !ctx) return <CrmPersonSkeleton />;

  const { person } = data;
  const team = ctx.team;
  const openFollowups = data.followups.filter((row) => !row.doneAt);
  const nextStep = openFollowups[0] || null;

  const moveTo = async (stage: CrmStage) => {
    if (stage === person.stage) return;
    if (REASON_STAGES.has(stage)) {
      setClosing(stage as 'lost' | 'passed');
      return;
    }
    await crmRequest(`/api/admin/crm/people/${person.id}`, { method: 'PATCH', body: { stage } });
    void load();
  };

  const saveNote = async () => {
    if (!note.trim()) return;
    setBusy(true);
    const response = await crmRequest(`/api/admin/crm/people/${person.id}/notes`, { method: 'POST', body: { body: note } });
    setBusy(false);
    if (response.ok) {
      setNote('');
      setWriting(false);
      void load();
    }
  };

  const saveNext = async () => {
    if (!nextTitle.trim() || !nextDay) return;
    setBusy(true);
    const response = await crmRequest(`/api/admin/crm/people/${person.id}/followups`, { method: 'POST', body: { title: nextTitle, dueOn: nextDay } });
    setBusy(false);
    if (response.ok) {
      setNextTitle('');
      setNextDay('');
      setAdding(false);
      void load();
    }
  };

  const details: Array<[typeof Mail, React.ReactNode]> = [];
  if (person.kind === 'lead') {
    details.push([
      Shapes,
      <span key="t" className="flex items-center justify-between gap-2">
        {person.leadType ? <TypeChip type={person.leadType} /> : <span className="text-content-tertiary">No type yet</span>}
        <button type="button" onClick={() => setTyping(true)} className="text-xs font-medium text-content-secondary hover:text-content-primary">
          {person.leadType ? 'Change' : 'Set type'}
        </button>
      </span>,
    ]);
  }
  details.push(
    [
      UserRoundCheck,
      person.ownerUserId ? (
        <span key="o" className="inline-flex items-center gap-1.5">Looked after by <Who userId={person.ownerUserId} team={team} size="xs" /> {person.ownerUserId === ctx.me ? 'you' : firstName(team, person.ownerUserId)}</span>
      ) : (
        <span key="o" className="text-content-tertiary">Nobody looks after them yet. Pick someone in Edit.</span>
      ),
    ]
  );
  details.push([
    Compass,
    person.source ? (
      <span key="s" className="flex min-w-0 items-center gap-2">
        <span className="w-[92px] shrink-0 text-content-tertiary">Came from</span>
        <SourceChip source={person.source} detail={person.sourceDetail} />
      </span>
    ) : (
      <span key="s" className="flex items-center gap-2">
        <span className="w-[92px] shrink-0 text-content-tertiary">Came from</span>
        <button type="button" onClick={() => setEditing(true)} className="text-xs font-medium text-content-secondary hover:text-content-primary">
          Set it
        </button>
      </span>
    ),
  ]);
  if (data.introducedBy) {
    details.push([
      Handshake,
      <span key="i" className="flex min-w-0 items-center gap-2">
        <span className="w-[92px] shrink-0 text-content-tertiary">Introduced by</span>
        <Link href={`/admin/crm/p/${data.introducedBy.id}`} className="truncate font-medium text-brand underline decoration-brand/30 underline-offset-2">
          {data.introducedBy.name}
        </Link>
      </span>,
    ]);
  }
  if (person.email) details.push([Mail, <a key="e" href={`mailto:${person.email}`} className="hover:underline">{person.email}</a>]);
  if (person.phone) details.push([Phone, <a key="p" href={`tel:${person.phone}`} className="font-mono hover:underline">{person.phone}</a>]);
  if (person.city) details.push([MapPin, person.city]);
  if (person.metAt) details.push([Handshake, `Met at ${person.metAt.replace(/^(at|met at)\s+/i, '')}`]);
  if (person.kind === 'investor') details.push([Building2, person.amountUsd ? `${shortMoney(person.amountUsd, 'USD', null)}${rate ? ` (${shortMoney(person.amountUsd, 'NGN', rate)})` : ''}` : 'No amount yet']);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={person.name} kind={person.kind} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-[28px] font-bold leading-tight tracking-[-0.02em] text-content-primary">{person.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-content-secondary">
              {person.company && person.companyId ? (
                <Link href={`/admin/crm/company/${person.companyId}`} className="hover:underline">
                  {person.company}
                </Link>
              ) : null}
              <KindBadge kind={person.kind} />
              {person.kind === 'lead' && person.leadType ? <TypeChip type={person.leadType} /> : null}
              {person.role ? <span className="text-content-tertiary">{person.role}</span> : null}
            </div>
          </div>
          <div className="relative flex flex-wrap items-center gap-2">
            <Button size="sm" className="h-9" onClick={() => setDrafting(true)}>
              <Sparkles /> Draft a follow-up
            </Button>
            <label htmlFor="crm-stage" className="sr-only">
              Stage
            </label>
            <select
              id="crm-stage"
              value={person.stage}
              onChange={(event) => moveTo(event.target.value as CrmStage)}
              className="h-9 rounded-full border border-brand/40 bg-brand/10 px-3 text-sm font-semibold text-content-primary"
            >
              {STAGES_BY_KIND[person.kind].map((stage) => (
                <option key={stage} value={stage}>
                  {CRM_STAGE_LABEL[stage]}
                </option>
              ))}
            </select>
            <Button variant="outline" size="icon" aria-label="More" aria-expanded={menu} onClick={() => setMenu((open) => !open)}>
              <MoreHorizontal />
            </Button>
            {menu ? (
              <div className="absolute right-0 top-11 z-20 w-48 overflow-hidden rounded-xl border border-stroke-control bg-bg-surface shadow-lg">
                <button type="button" onClick={() => { setMenu(false); setEditing(true); }} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-bg-hover">
                  <Pencil className="h-4 w-4" aria-hidden="true" /> Edit details
                </button>
                <button type="button" onClick={() => { setMenu(false); setRemoving(true); }} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-status-error hover:bg-bg-hover">
                  <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove for good
                </button>
              </div>
            ) : null}
          </div>
        </div>
        {person.closedReason ? (
          <div className="text-sm text-content-secondary">
            Why {person.stage === 'passed' ? 'they passed' : 'we lost them'}: <span className="font-medium text-content-primary">{person.closedReason}</span>
            {person.closedNote ? `. ${person.closedNote}` : ''}
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <Glass className="p-4">
            <div className="text-xs font-semibold text-content-tertiary">Where things stand</div>
            <div className="mt-1.5 text-sm leading-relaxed text-content-primary">
              {data.summary || (data.noteCount < 2 ? 'Write one more note and a short summary shows here.' : 'No summary yet.')}
            </div>
            {data.summary ? <div className="mt-2 text-[11px] text-content-tertiary">Written by AI from {data.noteCount} notes</div> : null}
          </Glass>
          <Glass className="p-4">
            <div className="text-xs font-semibold text-content-tertiary">Next step</div>
            {nextStep ? (
              <div className="-mx-4 -mb-3">
                <FollowupRow followup={nextStep} team={team} me={ctx.me} today={ctx.today} onChanged={load} />
              </div>
            ) : adding ? (
              <div className="mt-2 flex flex-col gap-2">
                <input value={nextTitle} onChange={(event) => setNextTitle(event.target.value)} placeholder="What to do" aria-label="What to do" className="h-9 rounded-md border border-stroke-control bg-transparent px-3 text-sm" />
                <div className="flex gap-2">
                  <input type="date" min={ctx.today} value={nextDay} onChange={(event) => setNextDay(event.target.value)} aria-label="When" className="h-9 flex-1 rounded-md border border-stroke-control bg-transparent px-2 font-mono text-sm" />
                  <Button size="sm" className="h-9" onClick={saveNext} disabled={busy || !nextTitle.trim() || !nextDay}>
                    Add
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-1.5">
                <div className="text-sm text-content-tertiary">Nothing planned.</div>
                <Button size="sm" variant="outline" className="mt-2" onClick={() => { setAdding(true); setNextDay(addDays(ctx.today, 2)); }}>
                  <Plus /> Add a next step
                </Button>
              </div>
            )}
          </Glass>
        </div>

        {openFollowups.length > 1 ? (
          <Glass className="divide-y divide-stroke-subtle overflow-hidden">
            {openFollowups.slice(1).map((row) => (
              <FollowupRow key={row.id} followup={row} team={team} me={ctx.me} today={ctx.today} onChanged={load} />
            ))}
          </Glass>
        ) : null}

        <div className="mt-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-content-primary">History</h2>
          <Button size="sm" variant="ghost" onClick={() => setWriting((open) => !open)}>
            <Plus /> Add a note
          </Button>
        </div>
        {writing ? (
          <Glass className="p-3">
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              autoFocus
              rows={3}
              aria-label="Note"
              placeholder={`What happened with ${person.name.split(' ')[0]}?`}
              className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-content-tertiary"
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setWriting(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={saveNote} disabled={busy || !note.trim()}>
                Save note
              </Button>
            </div>
          </Glass>
        ) : null}
        <ol className="relative flex flex-col gap-4 pl-1">
          <span aria-hidden="true" className="absolute bottom-2 left-[13px] top-2 w-px bg-stroke-strong" />
          {data.notes.map((entry) => {
            const Icon = SOURCE_ICON[entry.source] || Pencil;
            return (
              <li key={entry.id} className="relative flex gap-3">
                <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-stroke-control bg-bg-surface">
                  <Icon className="h-3 w-3 text-content-tertiary" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[11px] text-content-tertiary">
                    {noteDate(entry.createdAt)} · <span className="font-sans">{entry.authorUserId ? firstName(team, entry.authorUserId) : NO_AUTHOR[entry.source] || 'from the app'}</span>
                    {SOURCE_SUFFIX[entry.source] || ''}
                  </div>
                  <div className={cn('mt-0.5 whitespace-pre-line text-sm', entry.source === 'stage' || entry.source === 'draft' ? 'text-content-secondary' : 'text-content-primary')}>{entry.body}</div>
                </div>
              </li>
            );
          })}
          {!data.notes.length ? <li className="pl-9 text-sm text-content-tertiary">No notes yet.</li> : null}
        </ol>
      </div>

      <div className="flex flex-col gap-4">
        <Glass className="overflow-hidden">
          <GlassHeader title="Details" action={<Button size="sm" variant="ghost" onClick={() => setEditing(true)}>Edit</Button>} />
          <div className="flex flex-col gap-2.5 p-4 text-sm">
            {details.map(([Icon, value], index) => (
              <div key={index} className="flex items-start gap-2.5">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-content-tertiary" aria-hidden="true" />
                <span className="min-w-0 break-words text-content-primary">{value}</span>
              </div>
            ))}
          </div>
        </Glass>
        <Glass className="overflow-hidden">
          <GlassHeader title="In the app" />
          <div className="p-4 text-sm">
            {data.health ? (
              <HealthCard health={data.health} onFollowup={() => { setAdding(true); setNextTitle(`Check in with ${person.name.split(' ')[0]}`); setNextDay(addDays(ctx.today, 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
            ) : person.linkedWorkspaceId ? (
              <div className="flex items-center gap-3">
                <Avatar name={person.linkedTeamName || person.name} />
                <div>
                  <div className="font-medium text-content-primary">{person.linkedTeamName || 'Their team'}</div>
                  <div className="text-xs text-content-tertiary">{TEAM_STATE[person.linkedTeamState || ''] || 'Signed up'}</div>
                </div>
              </div>
            ) : (
              <div className="text-content-tertiary">
                {person.email ? 'Not signed up with this email yet. When they do, their team shows here by itself.' : 'Add their email and their team shows here once they sign up.'}
              </div>
            )}
            {person.linkedWorkspaceId ? (
              <Link href="/admin/teams" className="mt-3 inline-block text-xs font-medium text-content-secondary hover:underline">
                Open Teams in Admin
              </Link>
            ) : null}
          </div>
        </Glass>
        {data.introduced.length ? (
          <Glass className="overflow-hidden">
            <GlassHeader
              title={`${person.name.split(' ')[0]} has introduced ${data.introduced.length} ${data.introduced.length === 1 ? 'person' : 'people'}`}
              hint={introducedLine(data.introduced)}
            />
            <div className="divide-y divide-stroke-subtle">
              {data.introduced.map((mate) => (
                <Link key={mate.id} href={`/admin/crm/p/${mate.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-bg-hover">
                  <Avatar name={mate.name} kind={mate.kind} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{mate.name}</div>
                    <div className="truncate text-xs text-content-tertiary">{CRM_STAGE_LABEL[mate.stage]}</div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-content-tertiary" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </Glass>
        ) : null}
        {data.colleagues.length ? (
          <Glass className="overflow-hidden">
            <GlassHeader title={`Also at ${person.company}`} />
            <div className="divide-y divide-stroke-subtle">
              {data.colleagues.map((mate) => (
                <Link key={mate.id} href={`/admin/crm/p/${mate.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-bg-hover">
                  <Avatar name={mate.name} kind={mate.kind} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{mate.name}</div>
                    <div className="truncate text-xs text-content-tertiary">{[mate.role, CRM_STAGE_LABEL[mate.stage]].filter(Boolean).join(' · ')}</div>
                  </div>
                </Link>
              ))}
            </div>
          </Glass>
        ) : null}
      </div>

      {drafting ? <DraftSheet person={person} onClose={() => { setDrafting(false); void load(); }} onDrafted={noop} /> : null}
      {typing ? <TypeSheet person={person} onClose={() => setTyping(false)} onSaved={() => { setTyping(false); void load(); }} /> : null}
      {editing ? <EditSheet person={person} team={team} me={ctx.me} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); void load(); }} /> : null}
      {removing ? <RemoveSheet person={person} onClose={() => setRemoving(false)} onRemoved={() => router.replace('/admin/crm')} /> : null}
      {closing ? <StageDialog personId={person.id} name={person.name} stage={closing} onClose={() => setClosing(null)} onMoved={() => { setClosing(null); void load(); }} /> : null}
    </div>
  );
}
