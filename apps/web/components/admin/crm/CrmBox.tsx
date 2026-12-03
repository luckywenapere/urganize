'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  ArrowRight,
  ArrowUp,
  AtSign,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardPaste,
  Flag,
  Info,
  Search,
  Shapes,
  Tag,
  User,
  UserPlus,
  UserRoundCheck,
  Compass,
  Handshake,
} from '@/components/icons';
import { cn } from '@/lib/utils';
import type { PlanItem } from '@/lib/crm/plan';
import { readCrmInput } from '@/lib/crm/read';
import { CRM_KIND_LABEL, CRM_STAGE_LABEL } from '@/lib/crm/stages';
import { dueLabel } from '@/lib/crm/views';
import { crmRequest, type BoxResult, type OptionPerson, type SavedSummary, type Teammate } from './api';
import { Avatar, firstName, Glass, KindBadge, SourceChip, Spinner, TypeChip, Who } from './bits';

// The one box (#1485, mocks screens 1 to 7): write a note, paste a WhatsApp
// chat or an email, or ask a question. To talk, people use their phone
// keyboard's own mic. What it saved shows underneath with Undo and Fix.

type Props = {
  me: string;
  team: Teammate[];
  today: string;
  onChanged: () => void;
  autoFocus?: boolean;
  className?: string;
};

const CHECK_COPY: Record<'no_name' | 'newsletter' | 'ai_down', string> = {
  no_name: 'No name in it, so it does not know who this is. It is waiting in To check for anyone to sort.',
  newsletter: 'This looks like a newsletter, not a note. It is waiting in To check.',
  ai_down: 'The AI could not read it just now. Your note is safe in To check, where you can try again.',
};

function Field({ icon: Icon, label, children }: { icon: typeof User; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-1.5 text-sm">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-content-tertiary" aria-hidden="true" />
      <span className="w-24 shrink-0 text-content-tertiary">{label}</span>
      <span className="min-w-0 flex-1 text-content-primary">{children}</span>
    </div>
  );
}

function SavedCard({ save, me, team, today, onUndo, undoing }: { save: SavedSummary; me: string; team: Teammate[]; today: string; onUndo: () => void; undoing: boolean }) {
  const handedTo = save.people.find((person) => person.followup && person.followup.assigneeUserId !== me)?.followup?.assigneeUserId;
  return (
    <Glass className="p-4" role="status">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 text-brand" aria-hidden="true" />
        <div className="flex-1 text-sm font-semibold text-content-primary">{save.headline}</div>
        <Button variant="ghost" size="sm" onClick={onUndo} disabled={undoing}>
          {undoing ? <Spinner /> : 'Undo'}
        </Button>
      </div>
      <div className="mt-2 divide-y divide-stroke-subtle">
        {save.people.map((person) => (
          <div key={person.id} className="py-1">
            <Field icon={User} label="Person">
              <Link href={`/admin/crm/p/${person.id}`} className="font-medium hover:underline">
                {person.name}
              </Link>
              {person.created ? <span className="ml-1.5 text-xs text-content-tertiary">new</span> : null}
            </Field>
            {person.company ? (
              <Field icon={Building2} label="Company">
                {person.company}
              </Field>
            ) : null}
            <Field icon={Tag} label="Kind">
              <KindBadge kind={person.kind} />
            </Field>
            {person.leadType ? (
              <Field icon={Shapes} label="Type">
                <TypeChip type={person.leadType} />
              </Field>
            ) : null}
            {person.source ? (
              <Field icon={Compass} label="Came from">
                <SourceChip source={person.source} />
              </Field>
            ) : null}
            {person.introducedBy ? (
              <Field icon={Handshake} label="Introduced by">
                {person.introducedBy}
              </Field>
            ) : null}
            <Field icon={Flag} label="Stage">
              {CRM_STAGE_LABEL[person.stage]}
            </Field>
            {person.followup ? (
              <>
                <Field icon={CalendarDays} label="Next">
                  {person.followup.title}, <span className="font-mono text-[13px]">{dueLabel(person.followup, today)}</span>
                </Field>
                <Field icon={UserRoundCheck} label="Whose">
                  {person.followup.assigneeUserId === me ? 'You' : firstName(team, person.followup.assigneeUserId)}
                </Field>
              </>
            ) : null}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2 border-t border-stroke-subtle pt-3 text-xs text-content-tertiary">
        <Who userId={save.authorUserId} team={team} size="xs" />
        <span className="flex-1">Added by {save.authorUserId === me ? 'you' : firstName(team, save.authorUserId)} · just now</span>
        {save.people[0] ? (
          <Link href={`/admin/crm/p/${save.people[0].id}`} className="font-medium text-content-secondary hover:text-content-primary">
            Fix
          </Link>
        ) : null}
      </div>
      {handedTo ? <div className="mt-2 text-xs text-brand">{firstName(team, handedTo)} was notified</div> : null}
    </Glass>
  );
}

function OptionCard({ person, selected, onSelect, team }: { person: OptionPerson; selected: boolean; onSelect: () => void; team: Teammate[] }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors',
        selected ? 'border-brand bg-brand/10' : 'border-stroke-control bg-bg-surface/60 hover:bg-bg-hover'
      )}
    >
      <Avatar name={person.name} kind={person.kind} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold text-content-primary">{person.name}</div>
        <div className="truncate text-xs text-content-tertiary">
          {[person.company || CRM_KIND_LABEL[person.kind], CRM_STAGE_LABEL[person.stage], person.ownerUserId ? firstName(team, person.ownerUserId) : null].filter(Boolean).join(' · ')}
        </div>
      </div>
      <span className={cn('h-4 w-4 shrink-0 rounded-full border', selected ? 'border-[5px] border-brand' : 'border-stroke-strong')} aria-hidden="true" />
    </button>
  );
}

function Tick({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={label}
      onClick={onToggle}
      className={cn('mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border', on ? 'border-brand bg-brand text-content-inverse' : 'border-stroke-strong')}
    >
      {on ? <svg viewBox="0 0 16 16" className="h-3 w-3" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg> : null}
    </button>
  );
}

function Review({
  result,
  team,
  me,
  today,
  onSave,
  saving,
}: {
  result: Extract<BoxResult, { status: 'review' }>;
  team: Teammate[];
  me: string;
  today: string;
  onSave: (items: PlanItem[]) => void;
  saving: boolean;
}) {
  const [items, setItems] = useState<PlanItem[]>(() => result.items.map((item) => ({ ...item })));
  const asking = items.filter((item) => item.target.type === 'ask');
  const pasted = result.mode === 'chat' || result.mode === 'email';
  const [choice, setChoice] = useState<Record<string, string>>({});

  const update = (key: string, change: (item: PlanItem) => PlanItem) => setItems((list) => list.map((item) => (item.key === key ? change(item) : item)));

  const resolved = items.map((item) => {
    if (item.target.type !== 'ask') return item;
    const picked = choice[item.key];
    if (!picked) return item;
    if (picked === 'new') return { ...item, target: { type: 'new' as const } };
    return { ...item, target: { type: 'existing' as const, personId: picked, why: 'name' as const } };
  });
  const unresolved = resolved.some((item) => item.include && item.target.type === 'ask');
  const count = resolved.reduce((sum, item) => sum + (item.include ? 1 + (item.followup?.include ? 1 : 0) : 0), 0);

  // A single "which one?" reads as a question with a direct button, as in the mock.
  if (!pasted && asking.length === 1 && items.length === 1) {
    const item = items[0];
    const options = item.target.type === 'ask' ? item.target.options.map((id) => result.options[id]).filter(Boolean) : [];
    const picked = choice[item.key];
    const pickedName = picked && picked !== 'new' ? result.options[picked]?.name : null;
    const first = (item.name || 'them').split(' ')[0];
    const action = item.stage ? `Move ${pickedName || first} to ${CRM_STAGE_LABEL[item.stage]}` : `Save to ${pickedName || first}`;
    return (
      <div className="flex flex-col gap-2">
        <div className="text-sm font-semibold text-content-primary">Which {first}?</div>
        {options.map((option) => (
          <OptionCard key={option.id} person={option} team={team} selected={picked === option.id} onSelect={() => setChoice({ [item.key]: option.id })} />
        ))}
        <button
          type="button"
          onClick={() => setChoice({ [item.key]: 'new' })}
          aria-pressed={picked === 'new'}
          className={cn('flex items-center gap-3 rounded-xl border border-dashed p-3 text-left text-sm', picked === 'new' ? 'border-brand bg-brand/10' : 'border-stroke-strong hover:bg-bg-hover')}
        >
          <UserPlus className="h-4 w-4 text-content-tertiary" aria-hidden="true" />
          Someone new
        </button>
        <Button className="mt-1 w-full" size="lg" disabled={!picked || saving} onClick={() => onSave(resolved)}>
          {saving ? <Spinner /> : picked === 'new' ? `Add ${item.name}` : action}
        </Button>
      </div>
    );
  }

  return (
    <Glass className="overflow-hidden">
      <div className="flex items-center gap-2 border-b border-stroke-subtle px-4 py-3 text-sm">
        <span className="flex-1 font-semibold text-content-primary">
          Found {count} thing{count === 1 ? '' : 's'} to save
        </span>
        {pasted && result.messageCount ? <span className="font-mono text-xs text-content-tertiary">from {result.messageCount} messages</span> : null}
      </div>
      <div className="divide-y divide-stroke-subtle">
        {items.map((item) => (
          <div key={item.key} className="px-4 py-3">
            <div className="flex items-start gap-3">
              <Tick on={item.include} onToggle={() => update(item.key, (it) => ({ ...it, include: !it.include }))} label={`Save ${item.name}`} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-content-primary">
                  {item.target.type === 'existing' ? result.options[item.target.personId]?.name || item.name : item.name}
                  <KindBadge kind={item.kind} />
                  {item.kind === 'lead' && item.leadType ? <TypeChip type={item.leadType} /> : null}
                  {item.stage ? <span className="text-xs text-content-tertiary">{CRM_STAGE_LABEL[item.stage]}</span> : null}
                  {item.target.type === 'new' ? <span className="text-xs text-content-tertiary">· new</span> : null}
                </div>
                <div className="mt-0.5 line-clamp-2 text-xs text-content-secondary">{item.note}</div>
                {item.target.type === 'ask' ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {item.target.options.map((id) => result.options[id]).filter(Boolean).map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setChoice((current) => ({ ...current, [item.key]: option.id }))}
                        className={cn('rounded-full border px-2.5 py-1 text-xs', choice[item.key] === option.id ? 'border-brand bg-brand/10 text-content-primary' : 'border-stroke-control text-content-secondary')}
                      >
                        {option.name}
                        {option.company ? `, ${option.company}` : ''}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setChoice((current) => ({ ...current, [item.key]: 'new' }))}
                      className={cn('rounded-full border border-dashed px-2.5 py-1 text-xs', choice[item.key] === 'new' ? 'border-brand bg-brand/10' : 'border-stroke-strong text-content-secondary')}
                    >
                      Someone new
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
            {item.followup ? (
              <div className="mt-2 flex items-start gap-3 pl-7">
                <Tick
                  on={item.include && item.followup.include}
                  onToggle={() => update(item.key, (it) => (it.followup ? { ...it, followup: { ...it.followup, include: !it.followup.include } } : it))}
                  label={`Save follow-up ${item.followup.title}`}
                />
                <div className="min-w-0 flex-1 text-sm">
                  <div className="text-content-primary">{item.followup.title}</div>
                  <div className="font-mono text-xs text-content-tertiary">
                    {dueLabel(item.followup, today)} · {item.followup.assigneeUserId === me ? 'you' : firstName(team, item.followup.assigneeUserId)}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ))}
      </div>
      <div className="border-t border-stroke-subtle p-3">
        <Button className="w-full" disabled={!count || unresolved || saving} onClick={() => onSave(resolved)}>
          {saving ? <Spinner /> : unresolved ? 'Pick who each one is' : `Save ${count} thing${count === 1 ? '' : 's'}`}
        </Button>
      </div>
    </Glass>
  );
}

export function CrmBox({ me, team, today, onChanged, autoFocus, className }: Props) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BoxResult | null>(null);
  const [sentText, setSentText] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);

  const mode = useMemo(() => (text.trim() ? readCrmInput(text).mode : 'note'), [text]);
  const buttonLabel = mode === 'question' ? 'Ask' : mode === 'chat' || mode === 'email' ? 'Sort it' : 'Save note';

  const submit = async () => {
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    const response = await crmRequest<BoxResult>('/api/admin/crm/box', { method: 'POST', body: { text: value } });
    setBusy(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    setResult(response.data);
    setSentText(value);
    if (response.data.status !== 'answer' && response.data.status !== 'review') {
      setText('');
      onChanged();
    }
    if (response.data.status === 'review') setText('');
  };

  const commit = async (items: PlanItem[]) => {
    if (result?.status !== 'review') return;
    setSaving(true);
    setError(null);
    const source = result.mode === 'chat' ? 'pasted_chat' : result.mode === 'email' ? 'pasted_email' : 'typed';
    const response = await crmRequest<{ status: 'saved'; save: SavedSummary }>('/api/admin/crm/box/commit', {
      method: 'POST',
      body: { items: items.filter((item) => item.include), source },
    });
    setSaving(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    setResult(response.data);
    onChanged();
  };

  const undo = async () => {
    if (result?.status !== 'saved') return;
    setUndoing(true);
    const response = await crmRequest(`/api/admin/crm/saves/${result.save.saveId}/undo`, { method: 'POST' });
    setUndoing(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    setResult(null);
    setText(sentText);
    onChanged();
  };

  const paste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) setText((current) => (current ? `${current}\n${clip}` : clip));
      field.current?.focus();
    } catch {
      setError('Your browser did not let us read the clipboard. Long-press the box and paste.');
    }
  };

  const mention = () => {
    setText((current) => `${current}${current && !current.endsWith(' ') ? ' ' : ''}@`);
    field.current?.focus();
  };

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <Glass className="p-3 focus-within:border-brand/60">
        <label htmlFor="crm-box" className="sr-only">
          Write a note, paste a chat or an email, or ask a question
        </label>
        <textarea
          id="crm-box"
          ref={field}
          value={text}
          autoFocus={autoFocus}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void submit();
          }}
          rows={text.split('\n').length > 3 ? 6 : 3}
          placeholder="Write a note, paste a chat or an email, or ask a question"
          className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-content-primary outline-none placeholder:text-content-tertiary"
        />
        <div className="mt-2 flex items-center gap-1">
          <Button type="button" variant="ghost" size="icon" aria-label="Paste" onClick={paste}>
            <ClipboardPaste />
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label="Hand to a teammate" onClick={mention}>
            <AtSign />
          </Button>
          <span className="ml-1 hidden flex-1 text-xs text-content-tertiary sm:block">
            {mode === 'chat' ? 'Looks like a chat. It will show what it found first.' : mode === 'email' ? 'Looks like an email. It will show what it found first.' : 'Type @ and a name to hand a follow-up to a teammate.'}
          </span>
          <span className="flex-1 sm:hidden" />
          <Button type="button" size="sm" onClick={submit} disabled={!text.trim() || busy}>
            {busy ? <Spinner /> : mode === 'question' ? <Search /> : <ArrowUp />}
            {buttonLabel}
          </Button>
        </div>
      </Glass>

      {error ? (
        <div role="alert" className="rounded-xl border border-status-error/30 bg-status-error/10 px-3 py-2 text-sm text-status-error">
          {error}
        </div>
      ) : null}

      {result?.status === 'saved' ? <SavedCard save={result.save} me={me} team={team} today={today} onUndo={undo} undoing={undoing} /> : null}

      {result?.status === 'review' ? <Review key={sentText} result={result} team={team} me={me} today={today} onSave={commit} saving={saving} /> : null}

      {result?.status === 'check' ? (
        <Glass className="flex items-start gap-3 p-4 text-sm" role="status">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <div className="flex-1 text-content-secondary">{CHECK_COPY[result.reason]}</div>
          <Link href="/admin/crm/check" className="shrink-0 text-sm font-medium text-content-primary hover:underline">
            To check
          </Link>
        </Glass>
      ) : null}

      {result?.status === 'answer' ? (
        <Glass className="p-4" role="status">
          {result.people[0] ? (
            <div className="mb-3 flex items-center gap-3">
              <Avatar name={result.people[0].name} kind={result.people[0].kind} />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-content-primary">{result.people[0].name}</div>
                <div className="truncate text-xs text-content-tertiary">
                  {[result.people[0].company, CRM_STAGE_LABEL[result.people[0].stage]].filter(Boolean).join(' · ')}
                </div>
              </div>
            </div>
          ) : null}
          <div className="whitespace-pre-line text-sm leading-relaxed text-content-primary">{result.answer.answer}</div>
          <div className="mt-3 text-xs text-content-tertiary">
            {result.byAi ? `Written by AI from ${result.answer.usedRefs.length || 'your'} note${result.answer.usedRefs.length === 1 ? '' : 's'}` : 'The latest notes, as written'}
          </div>
          {result.people[0] ? (
            <Link
              href={`/admin/crm/p/${result.people[0].id}`}
              className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-md border border-stroke-control text-sm font-medium hover:bg-bg-hover"
            >
              Open {result.people[0].name.split(' ')[0]}’s page
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : null}
        </Glass>
      ) : null}
    </div>
  );
}
