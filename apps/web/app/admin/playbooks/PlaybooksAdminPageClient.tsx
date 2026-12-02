'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth-store';
import { supabase } from '@/lib/supabase/client';
import { AdminPageSkeleton } from '@/components/loading/AdminPageSkeleton';
import { Sheet } from '@/components/admin/Sheet';
import { Badge, Card, SectionLabel, ToggleGroup, buttonVariants, cn } from '@/components/admin/ui';
import { Plus } from '@/components/icons';
import {
  CARD_PARTS,
  FEEDBACK_REASON_LABELS,
  LIVE_AREAS_AT_START,
  PLAYBOOK_AREAS,
  PLAYBOOK_AREA_LABELS,
  isPlaybookArea,
  type PlaybookArea,
  type PlaybookCard,
} from '@/lib/playbooks';
import type { AdminPlaybookFlag, AdminPlaybookPayload as CardsPayload } from '@/lib/playbooks-server';
import type { AdminSharedLesson } from '@/lib/playbook-lessons-server';

/** The cards payload plus lessons teams chose to share (#1477, mock screen 6). */
type AdminPlaybookPayload = CardsPayload & { sharedLessons: AdminSharedLesson[] };

// /admin/playbooks: UrgAns playbooks (#1448; mock docs/mocks/urgans-playbooks,
// screens 5 to 7). The eight areas, the cards in each, the thumbs-down flags
// waiting for review, and the card editor. The team drafts; only a publisher
// (PLAYBOOK_PUBLISHER_EMAILS) makes a card live. The backing GET's 401/403 is
// the real gate, like every admin page.

type Draft = {
  id: string | null;
  status: PlaybookCard['status'] | null;
  area: PlaybookArea;
  title: string;
  whenText: string;
  whatWeDo: string;
  why: string;
  inNigeria: string;
  mistakes: string;
  sourceNote: string;
  keywords: string;
};

const emptyDraft = (area: PlaybookArea): Draft => ({
  id: null,
  status: null,
  area,
  title: '',
  whenText: '',
  whatWeDo: '',
  why: '',
  inNigeria: '',
  mistakes: '',
  sourceNote: '',
  keywords: '',
});

const toDraft = (card: PlaybookCard): Draft => ({
  id: card.id,
  status: card.status,
  area: card.area,
  title: card.title,
  whenText: card.whenText,
  whatWeDo: card.whatWeDo,
  why: card.why,
  inNigeria: card.inNigeria,
  mistakes: card.mistakes,
  sourceNote: card.sourceNote,
  keywords: card.keywords.join(', '),
});

const STATUS_BADGE: Record<PlaybookCard['status'], { label: string; variant: 'default' | 'secondary' | 'outline' }> = {
  live: { label: 'Live', variant: 'default' },
  draft: { label: 'Draft', variant: 'secondary' },
  archived: { label: 'Archived', variant: 'outline' },
};

const fieldClass =
  'motion-focus mt-1.5 w-full rounded-xl border border-stroke-control bg-bg-base px-3 text-[15px] leading-6 text-content-primary outline-none placeholder:text-content-tertiary focus:border-brand';

export default function PlaybooksAdminPageClient() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.isLoading);

  const [payload, setPayload] = useState<AdminPlaybookPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<'cards' | 'review' | 'lessons'>('cards');
  const [area, setArea] = useState<PlaybookArea>('promotion');
  const [editing, setEditing] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const call = useCallback(async (init: RequestInit = {}) => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) return null;
    return fetch('/api/admin/playbooks', {
      ...init,
      headers: { Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
      cache: 'no-store',
    });
  }, []);

  const load = useCallback(
    async (options: { asGate?: boolean } = {}) => {
      try {
        const response = await call();
        if (!response || response.status === 401 || response.status === 403) {
          if (options.asGate) router.replace('/dashboard');
          return;
        }
        const body = (await response.json().catch(() => ({}))) as Partial<AdminPlaybookPayload> & { error?: string };
        if (!response.ok) {
          setError(body.error || 'Could not load the playbooks.');
          return;
        }
        setPayload({
          ready: body.ready !== false,
          canPublish: Boolean(body.canPublish),
          cards: body.cards ?? [],
          flags: body.flags ?? [],
          votes: body.votes ?? {},
          sharedLessons: body.sharedLessons ?? [],
        });
      } catch {
        setError('Could not load the playbooks.');
      }
    },
    [call, router]
  );

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/auth');
      return;
    }
    void load({ asGate: true });
  }, [authLoading, user, router, load]);

  const send = async (method: 'POST' | 'PATCH', body: unknown, done: string): Promise<boolean> => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await call({ method, body: JSON.stringify(body) });
      const result = (await response?.json().catch(() => ({}))) as { error?: string };
      if (!response || !response.ok) {
        setError(result?.error || 'Could not save that.');
        return false;
      }
      setNotice(done);
      await load();
      return true;
    } finally {
      setBusy(false);
    }
  };

  const cardBody = (draft: Draft) => ({
    area: draft.area,
    title: draft.title,
    whenText: draft.whenText,
    whatWeDo: draft.whatWeDo,
    why: draft.why,
    inNigeria: draft.inNigeria,
    mistakes: draft.mistakes,
    sourceNote: draft.sourceNote,
    keywords: draft.keywords.split(','),
  });

  const save = async (draft: Draft) => {
    const ok = draft.id
      ? await send('PATCH', { id: draft.id, card: cardBody(draft) }, 'Saved.')
      : await send('POST', { card: cardBody(draft) }, 'Saved as a draft.');
    if (ok) setEditing(null);
  };

  const setStatus = async (draft: Draft, status: PlaybookCard['status'], done: string) => {
    if (!draft.id) return;
    // Save the text first, so publishing never sends an older version live.
    // An archived card cannot be edited, so restoring one skips this step.
    if (draft.status !== 'archived') {
      const saved = await send('PATCH', { id: draft.id, card: cardBody(draft) }, 'Saved.');
      if (!saved) return;
    }
    if (await send('PATCH', { id: draft.id, status }, done)) setEditing(null);
  };

  const cardsByArea = useMemo(() => {
    const map = new Map<PlaybookArea, PlaybookCard[]>();
    for (const card of payload?.cards ?? []) map.set(card.area, [...(map.get(card.area) ?? []), card]);
    return map;
  }, [payload]);

  if (authLoading || (!payload && !error)) {
    return <AdminPageSkeleton titleWidth="w-40" descriptionLines={1} table={{ columns: 4, rows: 6 }} />;
  }

  const flags = payload?.flags ?? [];
  const sharedLessons = payload?.sharedLessons ?? [];
  const areaCards = cardsByArea.get(area) ?? [];

  return (
    <div>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl text-content-primary">Playbooks</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-content-secondary">
            What the AI knows from us. A card is used in answers the moment it is published. No retraining.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing(emptyDraft(area))}
          className={buttonVariants()}
          disabled={!payload?.ready}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New card
        </button>
      </div>

      <div role="status" aria-live="polite">
        {error ? (
          <p role="alert" className="mt-4 rounded-lg border border-status-error/30 bg-status-error/10 px-3 py-2 text-sm text-status-error">
            {error}
          </p>
        ) : null}
        {notice ? <p className="mt-4 text-sm text-content-secondary">{notice}</p> : null}
      </div>

      {payload && !payload.ready ? (
        <p className="mt-6 rounded-lg border border-status-warning/30 bg-status-warning/10 px-3 py-2 text-sm text-status-warning">
          The playbook tables are not in the database yet. Apply 20261129120000_urgans_playbooks.sql.
        </p>
      ) : null}
      {payload?.ready && !payload.canPublish ? (
        <p className="mt-4 text-sm text-content-secondary">You can write and save drafts. Only Oyin publishes them.</p>
      ) : null}

      {payload?.ready ? (
        <>
          <ToggleGroup
            className="mt-6 max-w-md"
            label="Show"
            value={tab}
            onValueChange={setTab}
            options={[
              { value: 'cards', label: 'Cards' },
              { value: 'review', label: `Flagged answers${flags.length ? ` · ${flags.length}` : ''}` },
              { value: 'lessons', label: `Shared lessons${sharedLessons.length ? ` · ${sharedLessons.length}` : ''}` },
            ]}
          />

          {tab === 'cards' ? (
            <>
              <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {PLAYBOOK_AREAS.map((key) => {
                  const cards = cardsByArea.get(key) ?? [];
                  const live = cards.filter((card) => card.status === 'live').length;
                  const drafts = cards.filter((card) => card.status === 'draft').length;
                  const on = key === area;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setArea(key)}
                      aria-pressed={on}
                      className={cn(
                        'motion-focus rounded-2xl border bg-bg-surface p-4 text-left transition-colors',
                        on ? 'border-brand' : 'border-stroke-default hover:border-stroke-strong'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-content-primary">{PLAYBOOK_AREA_LABELS[key]}</span>
                        {live ? <Badge>Live</Badge> : cards.length ? <Badge variant="secondary">Draft</Badge> : <Badge variant="outline">Empty</Badge>}
                      </div>
                      <p className="mt-1 text-[13px] text-content-secondary">
                        {live} live{drafts ? ` · ${drafts} to check` : ''}
                      </p>
                      {!live && LIVE_AREAS_AT_START.includes(key) && drafts ? (
                        <p className="mt-2 text-xs text-status-warning">Starter cards. Needs your experience.</p>
                      ) : null}
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-content-tertiary">
                Only live cards are used in answers. An area with no live cards gets general answers, with no playbook line.
              </p>

              <section className="mt-8">
                <SectionLabel>{PLAYBOOK_AREA_LABELS[area]}</SectionLabel>
                {areaCards.length === 0 ? (
                  <p className="text-sm text-content-tertiary">No cards yet.</p>
                ) : (
                  <Card className="divide-y divide-stroke-default">
                    {areaCards.map((card) => {
                      const votes = payload.votes[card.id];
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => setEditing(toDraft(card))}
                          className="motion-focus flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-bg-hover"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-content-primary">{card.title}</span>
                            <span className="block truncate text-xs text-content-secondary">
                              {card.keywords.length ? card.keywords.slice(0, 5).join(', ') : 'No words yet'}
                            </span>
                          </span>
                          {votes ? (
                            <span className="shrink-0 text-xs tabular-nums text-content-secondary">
                              {votes.up} up · {votes.down} down
                            </span>
                          ) : null}
                          <Badge variant={STATUS_BADGE[card.status].variant}>{STATUS_BADGE[card.status].label}</Badge>
                        </button>
                      );
                    })}
                  </Card>
                )}
              </section>
            </>
          ) : tab === 'lessons' ? (
            <section className="mt-6">
              <p className="mb-4 text-sm text-content-secondary">
                Lessons teams saved after a release and chose to share. Names and numbers were removed before they reached
                you. Adding one makes a draft card you still need to finish and publish.
              </p>
              {sharedLessons.length === 0 ? (
                <p className="text-sm text-content-tertiary">No shared lessons yet.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {sharedLessons.map((lesson) => (
                    <li key={lesson.id}>
                      <Card className="p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="secondary">{PLAYBOOK_AREA_LABELS[lesson.area]}</Badge>
                          <span className="text-xs text-content-tertiary">
                            A team · names and numbers removed ·{' '}
                            {new Date(lesson.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                          </span>
                        </div>
                        <p className="mt-3 text-sm font-semibold text-content-primary">{lesson.title}</p>
                        {lesson.body ? <p className="mt-1 text-sm leading-6 text-content-secondary">{lesson.body}</p> : null}
                        <div className="mt-4 flex flex-wrap gap-2">
                          <button
                            type="button"
                            className={buttonVariants()}
                            disabled={busy}
                            onClick={() =>
                              void send('PATCH', { lessonId: lesson.id, action: 'add' }, 'Added as a draft card. Finish it in Cards.')
                            }
                          >
                            Add as a draft card
                          </button>
                          <button
                            type="button"
                            className={buttonVariants({ variant: 'ghost' })}
                            disabled={busy}
                            onClick={() => void send('PATCH', { lessonId: lesson.id, action: 'dismiss' }, 'Dismissed.')}
                          >
                            Dismiss
                          </button>
                        </div>
                      </Card>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : (
            <section className="mt-6">
              {flags.length === 0 ? (
                <p className="text-sm text-content-tertiary">Nothing to review.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {flags.map((flag) => (
                    <FlagRow
                      key={flag.id}
                      flag={flag}
                      busy={busy}
                      onFix={() => {
                        const first = payload.cards.find((card) => card.id === flag.cards[0]?.id);
                        if (first) setEditing(toDraft(first));
                      }}
                      onResolve={(outcome) =>
                        void send('PATCH', { flagId: flag.id, outcome }, outcome === 'fixed' ? 'Marked fixed.' : 'Dismissed.')
                      }
                    />
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      ) : null}

      {editing ? (
        <CardEditor
          draft={editing}
          canPublish={Boolean(payload?.canPublish)}
          busy={busy}
          onChange={setEditing}
          onClose={() => setEditing(null)}
          onSave={() => void save(editing)}
          onStatus={(status, done) => void setStatus(editing, status, done)}
        />
      ) : null}
    </div>
  );
}

function FlagRow({
  flag,
  busy,
  onFix,
  onResolve,
}: {
  flag: AdminPlaybookFlag;
  busy: boolean;
  onFix: () => void;
  onResolve: (outcome: 'fixed' | 'dismissed') => void;
}) {
  const parts: Array<[string, string | null]> = [
    ['They asked', flag.question],
    ['The AI said', flag.answer],
    ['Their note', flag.note],
  ];
  return (
    <li>
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          {flag.cards.map((card) => (
            <Badge key={card.id} variant="secondary">
              {card.area ? `${PLAYBOOK_AREA_LABELS[card.area]}: ` : ''}
              {card.title}
            </Badge>
          ))}
          <Badge variant="destructive">{FEEDBACK_REASON_LABELS[flag.reason]}</Badge>
          <span className="text-xs text-content-tertiary">
            {new Date(flag.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
          </span>
        </div>
        <div className="mt-3 grid gap-3 lg:grid-cols-3">
          {parts.map(([label, value]) => (
            <div key={label}>
              <p className="text-xs font-medium text-content-secondary">{label}</p>
              <p className="mt-1 line-clamp-6 whitespace-pre-wrap text-sm leading-6 text-content-primary">{value || 'Nothing'}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={onFix} className={buttonVariants()} disabled={busy}>
            Fix the card
          </button>
          <button type="button" onClick={() => onResolve('fixed')} className={buttonVariants({ variant: 'outline' })} disabled={busy}>
            Mark fixed
          </button>
          <button type="button" onClick={() => onResolve('dismissed')} className={buttonVariants({ variant: 'ghost' })} disabled={busy}>
            Dismiss
          </button>
        </div>
      </Card>
    </li>
  );
}

function CardEditor({
  draft,
  canPublish,
  busy,
  onChange,
  onClose,
  onSave,
  onStatus,
}: {
  draft: Draft;
  canPublish: boolean;
  busy: boolean;
  onChange: (draft: Draft) => void;
  onClose: () => void;
  onSave: () => void;
  onStatus: (status: PlaybookCard['status'], done: string) => void;
}) {
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => onChange({ ...draft, [key]: value });
  const live = draft.status === 'live';

  return (
    <Sheet title={draft.id ? 'Edit card' : 'New card'} onClose={onClose} className="lg:max-w-2xl">
      <div className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
          <label className="block text-sm font-medium text-content-primary">
            Title
            <input value={draft.title} onChange={(event) => set('title', event.target.value)} maxLength={80} className={cn(fieldClass, 'h-11')} />
          </label>
          <label className="block text-sm font-medium text-content-primary">
            Area
            <select
              value={draft.area}
              onChange={(event) => isPlaybookArea(event.target.value) && set('area', event.target.value)}
              className={cn(fieldClass, 'h-11')}
            >
              {PLAYBOOK_AREAS.map((key) => (
                <option key={key} value={key}>
                  {PLAYBOOK_AREA_LABELS[key]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {CARD_PARTS.map(([key, label]) => (
          <label key={key} className="block text-sm font-medium text-content-primary">
            {label}
            <textarea
              value={draft[key]}
              onChange={(event) => set(key, event.target.value)}
              maxLength={600}
              rows={key === 'whatWeDo' ? 4 : 2}
              className={cn(fieldClass, 'resize-y py-2')}
            />
          </label>
        ))}
        <label className="block text-sm font-medium text-content-primary">
          Where this comes from
          <textarea
            value={draft.sourceNote}
            onChange={(event) => set('sourceNote', event.target.value)}
            maxLength={300}
            rows={2}
            placeholder="Our own bookings, 2024 to 2026"
            className={cn(fieldClass, 'resize-y py-2')}
          />
        </label>
        <label className="block text-sm font-medium text-content-primary">
          Words people use
          <input
            value={draft.keywords}
            onChange={(event) => set('keywords', event.target.value)}
            placeholder="show fee, promoter, december"
            className={cn(fieldClass, 'h-11')}
          />
          <span className="mt-1 block text-xs font-normal text-content-secondary">
            Separate with commas. The AI uses this card when a question has two of these words, or one phrase.
          </span>
        </label>

        {live && !canPublish ? (
          <p className="rounded-lg border border-status-warning/30 bg-status-warning/10 px-3 py-2 text-sm text-status-warning">
            This card is live. Saving your change takes it out of answers until Oyin publishes it again.
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 border-t border-stroke-default pt-4">
          {canPublish && draft.id && !live ? (
            <button type="button" disabled={busy} onClick={() => onStatus('live', 'Published. The AI uses it from now on.')} className={buttonVariants()}>
              Publish
            </button>
          ) : null}
          <button type="button" disabled={busy} onClick={onSave} className={buttonVariants({ variant: canPublish && draft.id && !live ? 'outline' : 'default' })}>
            {live && canPublish ? 'Save' : 'Save draft'}
          </button>
          {canPublish && live ? (
            <button type="button" disabled={busy} onClick={() => onStatus('draft', 'Taken out of answers.')} className={buttonVariants({ variant: 'outline' })}>
              Unpublish
            </button>
          ) : null}
          {draft.id && draft.status !== 'archived' ? (
            <button type="button" disabled={busy} onClick={() => onStatus('archived', 'Archived.')} className={cn(buttonVariants({ variant: 'ghost' }), 'ml-auto')}>
              Archive
            </button>
          ) : null}
          {draft.id && draft.status === 'archived' ? (
            <button type="button" disabled={busy} onClick={() => onStatus('draft', 'Back as a draft.')} className={cn(buttonVariants({ variant: 'ghost' }), 'ml-auto')}>
              Restore as draft
            </button>
          ) : null}
        </div>
      </div>
    </Sheet>
  );
}
