'use client';

import type { Db } from '@/lib/supabase/database';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import {
  ArrowUp,
  AtSign,
  CalendarClock,
  Check,
  CheckCircle2,
  Hourglass,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Sparkles,
  Trash2,
} from '@/components/icons';
import { ReplyText } from '@/components/chappi/ReplyText';
import { SkeletonBlock } from '@/components/loading/SkeletonBlock';
import { TASKS_CHANGED_EVENT } from '@/components/tasks/TaskUIProvider';
import { getSupabaseRealtime, supabase } from '@/lib/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { useAuthStore } from '@/lib/auth-store';
import { useReleaseStore } from '@/stores/useReleaseStore';
import { ensureAiConsent } from '@/stores/useAiConsentStore';
import { AI_CONSENT_COPY } from '@/lib/ai-consent';
import { readStreamedTurn } from '@/lib/chappi/stream-client';
import { URGANS_STREAM_HEADER, isStreamContentType } from '@/lib/chappi/stream-protocol';
import type { ChappiResponse } from '@/lib/chappi/types';
import {
  EVERYONE_TOKEN,
  filterMentionOptions,
  findMentionQuery,
  insertMention,
  splitMessageForDisplay,
  type ChatPerson,
} from '@/lib/chat-mentions';
import {
  TEAM_CHAT_MAX_LENGTH,
  URGANS_TAG,
  changeFootLine,
  mentionsUrgAns,
  mergeTeamChatMessages,
  teamChatTopic,
  withUrgAnsTag,
  type TeamChatMessage,
  type TeamChatRoom,
} from '@/lib/team-chat';

// The team chat for one rollout or project (2026-12-03, #1483; mock
// docs/mocks/team-chats). Everyone who can open the rollout or project talks
// here. UrgAns answers only when tagged (@UrgAns, or the Ask UrgAns chip), and
// a change it offers can only be said yes to by the person who asked.
//
// Live: the server sends a content-free "changed" ping on the room's Supabase
// Realtime topic; this screen then reads the room through the API, which
// checks access. It also reads again when it comes back into view.

type RoomPayload = {
  messages: TeamChatMessage[];
  hasMore: boolean;
  people?: ChatPerson[];
  canModerate: boolean;
};

const URGANS_PERSON: ChatPerson = { userId: 'urgans', name: URGANS_TAG };

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Your session expired. Sign in again and retry.');
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, { ...init, headers: { ...(await authHeaders()), ...(init.headers || {}) } });
  const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(payload.error || 'Something went wrong.');
  return payload;
}

const timeLabel = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

const dayLabel = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
};

const NAME_TONES = [
  'text-sky-700 dark:text-sky-300',
  'text-violet-700 dark:text-violet-300',
  'text-amber-700 dark:text-amber-300',
  'text-rose-700 dark:text-rose-300',
  'text-emerald-700 dark:text-emerald-300',
];
const toneFor = (id: string | null) => {
  let hash = 0;
  for (const char of id ?? '') hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return NAME_TONES[hash % NAME_TONES.length];
};

/** The 60% see-through card the app uses over its wallpapers. */
const GLASS = 'border border-stroke-default bg-bg-surface app-glass';

/** A message on its way, or one that did not send (#1504): shown as yours, with a way to try again. */
type Outgoing = { tempId: string; content: string; failed: boolean };

export function TeamChat({
  room,
  title,
  header,
  renderHeader,
  className = '',
}: {
  room: TeamChatRoom;
  title: string;
  /** Drawn above the messages (back button, cover, name). */
  header?: ReactNode;
  /** The same, given the people in the chat once they are read (the panel's faces). */
  renderHeader?: (people: ChatPerson[]) => ReactNode;
  className?: string;
}) {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const loadCommandCenter = useReleaseStore((state) => state.loadCommandCenter);
  const [messages, setMessages] = useState<TeamChatMessage[]>([]);
  const [people, setPeople] = useState<ChatPerson[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [canModerate, setCanModerate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  // The asker's own view of UrgAns writing, word by word. Everyone else gets
  // the saved reply when it is done.
  const [streaming, setStreaming] = useState<{ text: string } | null>(null);
  const [busyChangeId, setBusyChangeId] = useState<string | null>(null);
  const [outbox, setOutbox] = useState<Outgoing[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const reachedStart = useRef(false);
  const roomKey = `${room.kind}:${room.id}`;
  const base = `/api/team-chat/${room.kind}/${room.id}`;

  const markRead = useCallback(() => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    void call(`${base}/read`, { method: 'POST' }).catch(() => undefined);
  }, [base]);

  const refresh = useCallback(async () => {
    try {
      const payload = await call<RoomPayload>(base);
      setMessages((current) => mergeTeamChatMessages(current, payload.messages));
      if (payload.people) setPeople(payload.people);
      setCanModerate(payload.canModerate);
      // Once "Show earlier" has reached the start, a newer page never brings it back.
      if (!reachedStart.current) setHasMore((current) => current || payload.hasMore);
      setLoadError('');
      markRead();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load the chat.');
    } finally {
      setLoading(false);
    }
  }, [base, markRead]);

  // Read on arrival. A different room is a different component: callers key
  // TeamChat by room, so nothing from one room survives into another.
  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Live pings, and a read when the screen comes back into view.
  useEffect(() => {
    // Realtime is its own chunk, loaded on first use. Without it the chat still
    // reads again when it comes back into view.
    let cancelled = false;
    let client: Db | null = null;
    let channel: RealtimeChannel | null = null;
    getSupabaseRealtime().then(
      (loaded) => {
        if (cancelled) return;
        client = loaded;
        channel = loaded
          .channel(teamChatTopic(room))
          .on('broadcast', { event: 'changed' }, () => void refresh())
          .subscribe();
      },
      () => undefined
    );
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      cancelled = true;
      if (client && channel) void client.removeChannel(channel);
    };
    // roomKey names the room; `room` itself is a fresh object each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomKey, refresh]);

  const loadEarlier = async () => {
    const oldest = messages[0];
    if (!oldest) return;
    const list = listRef.current;
    const fromBottom = list ? list.scrollHeight - list.scrollTop : 0;
    try {
      const payload = await call<RoomPayload>(`${base}?before=${encodeURIComponent(oldest.createdAt)}`);
      setMessages((current) => mergeTeamChatMessages(payload.messages, current));
      setHasMore(payload.hasMore);
      if (!payload.hasMore) reachedStart.current = true;
      requestAnimationFrame(() => {
        if (list) list.scrollTop = list.scrollHeight - fromBottom;
      });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not load earlier messages.');
    }
  };

  // Newest message in view when one arrives (but not when an earlier page loads).
  const lastId = messages[messages.length - 1]?.id ?? null;
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [lastId, loading, streaming?.text, outbox.length]);

  const afterChange = () => {
    void loadCommandCenter({ force: true });
    window.dispatchEvent(new CustomEvent(TASKS_CHANGED_EVENT));
  };

  /** Runs one UrgAns turn in this room, streaming to the asker if the server allows. */
  const runUrgans = async (roomRequest: { messageId?: string; changeId?: string }) => {
    if (!(await ensureAiConsent())) {
      setNotice(AI_CONSENT_COPY.declined);
      return;
    }
    setStreaming({ text: '' });
    try {
      const response = await fetch('/api/urgans', {
        method: 'POST',
        headers: { ...(await authHeaders()), [URGANS_STREAM_HEADER]: '1' },
        body: JSON.stringify({ room: { kind: room.kind, id: room.id, ...roomRequest } }),
      });
      let final: ChappiResponse | null = null;
      if (response.ok && isStreamContentType(response.headers.get('content-type'))) {
        const turn = await readStreamedTurn(response, {
          onText: (delta) => setStreaming((current) => ({ text: (current?.text ?? '') + delta })),
          onReset: () => setStreaming({ text: '' }),
        });
        final = turn.final;
      } else {
        final = (await response.json().catch(() => null)) as ChappiResponse | null;
        if (!response.ok && final && 'error' in final && final.error) setNotice(final.error);
        else if (!response.ok) setNotice((final as { error?: string } | null)?.error || 'Chappi could not answer. Try again.');
      }
      if (final?.mode === 'deterministic') setNotice(final.notice || 'Chappi is not available right now.');
      else if (final?.mode === 'error') setNotice(final.error);
      else if (final?.mode === 'agent' && final.clientActions.length) afterChange();
    } catch {
      setNotice('Chappi could not answer. Check your connection and try again.');
    } finally {
      setStreaming(null);
      await refresh();
    }
  };

  // The message shows at once as yours. If it does not reach the server it
  // stays, marked, with a way to try again; the box is already free.
  const deliver = async (tempId: string, text: string) => {
    setOutbox((current) => current.map((item) => (item.tempId === tempId ? { ...item, failed: false } : item)));
    let id: string;
    try {
      ({ id } = await call<{ id: string }>(base, { method: 'POST', body: JSON.stringify({ content: text }) }));
    } catch {
      setOutbox((current) => current.map((item) => (item.tempId === tempId ? { ...item, failed: true } : item)));
      return;
    }
    await refresh();
    setOutbox((current) => current.filter((item) => item.tempId !== tempId));
    if (mentionsUrgAns(text)) await runUrgans({ messageId: id });
  };

  const send = async (content: string, askUrgans: boolean) => {
    const text = askUrgans ? withUrgAnsTag(content) : content.trim();
    if (!text) return;
    setNotice('');
    const tempId = `out-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setOutbox((current) => [...current, { tempId, content: text, failed: false }]);
    await deliver(tempId, text);
  };

  const sayYes = async (message: TeamChatMessage) => {
    setBusyChangeId(message.id);
    try {
      await runUrgans({ changeId: message.id });
    } finally {
      setBusyChangeId(null);
    }
  };

  const sayNo = async (message: TeamChatMessage) => {
    setBusyChangeId(message.id);
    try {
      await call(`${base}/messages/${message.id}`, { method: 'PATCH', body: JSON.stringify({ decision: 'no' }) });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not answer.');
    } finally {
      setBusyChangeId(null);
      await refresh();
    }
  };

  const edit = async (message: TeamChatMessage, content: string) => {
    await call(`${base}/messages/${message.id}`, { method: 'PATCH', body: JSON.stringify({ content }) });
    await refresh();
  };

  const remove = async (message: TeamChatMessage) => {
    try {
      await call(`${base}/messages/${message.id}`, { method: 'DELETE' });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not delete the message.');
    }
    await refresh();
  };

  const displayPeople = useMemo(() => [...people, URGANS_PERSON], [people]);
  const renderText = (content: string, onPrimary: boolean) =>
    splitMessageForDisplay(content, displayPeople).map((part, index) =>
      part.mention ? (
        <span
          key={index}
          className={`rounded px-0.5 font-semibold ${
            onPrimary
              ? 'bg-white/25 text-content-inverse'
              : mentionsUrgAns(part.text)
                ? 'bg-brand/15 text-brand'
                : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
          }`}
        >
          {part.text}
        </span>
      ) : (
        <span key={index}>{part.text}</span>
      )
    );

  return (
    <div className={`flex min-h-0 flex-1 flex-col ${className}`}>
      {renderHeader ? renderHeader(people) : header}
      <div
        ref={listRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3 pt-4"
        role="log"
        aria-label={`Team chat for ${title}`}
        aria-live="polite"
      >
        {hasMore ? (
          <div className="mb-4 flex justify-center">
            <button
              type="button"
              onClick={() => void loadEarlier()}
              className="motion-focus motion-press min-h-9 rounded-full px-3.5 text-[13px] font-medium text-content-secondary hover:bg-bg-hover"
            >
              Show earlier
            </button>
          </div>
        ) : null}
        {loading && !messages.length ? (
          <TeamChatSkeleton />
        ) : loadError && !messages.length ? (
          <div className={`mx-auto max-w-sm rounded-xl p-4 text-center text-sm text-content-secondary ${GLASS}`}>
            <p>{loadError}</p>
            <button
              type="button"
              onClick={() => void refresh()}
              className="motion-focus mt-2 min-h-9 rounded-full px-3 font-semibold text-content-primary hover:bg-bg-hover"
            >
              Try again
            </button>
          </div>
        ) : !messages.length && !streaming && !outbox.length ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
            <span className="grid size-14 place-items-center rounded-full bg-brand/15 text-brand" aria-hidden="true">
              <MessageCircle className="size-7" />
            </span>
            <p className="font-display text-[20px] text-content-primary">Talk about {title} here</p>
            <p className="max-w-xs text-sm leading-relaxed text-content-secondary">
              Everyone on {title} sees this chat. Tag <span className="font-medium text-content-primary">@Chappi</span> or tap Ask Chappi when you
              want Chappi’s help.
            </p>
          </div>
        ) : (
          <ol className="flex flex-col gap-4">
            {messages.map((message, index) => {
              const previous = messages[index - 1];
              const day = dayLabel(message.createdAt);
              const showDay = !previous || dayLabel(previous.createdAt) !== day;
              return (
                <li key={message.id} className="flex flex-col gap-4">
                  {showDay ? (
                    <div className="flex items-center gap-3 text-[11.5px] font-medium text-content-tertiary">
                      <span className="h-px flex-1 bg-stroke-default" />
                      {day}
                      <span className="h-px flex-1 bg-stroke-default" />
                    </div>
                  ) : null}
                  <ChatRow
                    message={message}
                    userId={userId}
                    canModerate={canModerate}
                    busy={busyChangeId === message.id}
                    anyBusy={Boolean(busyChangeId) || Boolean(streaming)}
                    renderText={renderText}
                    onYes={() => void sayYes(message)}
                    onNo={() => void sayNo(message)}
                    onEdit={(content) => edit(message, content)}
                    onDelete={() => void remove(message)}
                  />
                </li>
              );
            })}
            {outbox.map((item) => (
              <li key={item.tempId} className="flex flex-col items-end gap-1">
                <div className={`max-w-[86%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-brand/15 px-3.5 py-2.5 text-[14.5px] leading-relaxed text-content-primary ${item.failed ? '' : 'opacity-70'}`}>
                  {renderText(item.content, false)}
                </div>
                {item.failed ? (
                  <button
                    type="button"
                    onClick={() => void deliver(item.tempId, item.content)}
                    className="motion-focus inline-flex min-h-8 items-center gap-1.5 rounded-md px-1 text-[12.5px] font-medium text-status-error hover:bg-bg-hover"
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    Didn’t send. Tap to try again
                  </button>
                ) : (
                  <span className="text-[12px] text-content-tertiary">Sending</span>
                )}
              </li>
            ))}
            {streaming ? (
              <li>
                <UrgansBubble answering="you">
                  {streaming.text ? (
                    <ReplyText content={streaming.text} reveal={false} />
                  ) : (
                    <span className="inline-flex items-center gap-2 text-content-tertiary">
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      Thinking
                    </span>
                  )}
                </UrgansBubble>
              </li>
            ) : null}
          </ol>
        )}
      </div>
      {notice ? (
        <p className="mb-2 rounded-lg bg-bg-surface app-glass px-3 py-2 text-[13px] text-content-secondary" role="status">
          {notice}
        </p>
      ) : null}
      <TeamChatComposer
        people={people}
        userId={userId}
        disabled={Boolean(streaming)}
        onSend={send}
      />
    </div>
  );
}

/** The chat's loading state: the same rows a chat draws, a teammate, you, UrgAns. */
function TeamChatSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-label="Loading the chat" role="status">
      <div className="flex items-start gap-2.5">
        <SkeletonBlock className="size-7 shrink-0 rounded-full" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <SkeletonBlock className="h-3 w-24" />
          <SkeletonBlock className="h-4 w-3/4" />
        </div>
      </div>
      <div className="flex flex-col items-end gap-1">
        <SkeletonBlock className="h-10 w-48 rounded-2xl" />
        <SkeletonBlock className="h-3 w-12" />
      </div>
      <div className="flex items-start gap-2.5">
        <SkeletonBlock className="size-7 shrink-0 rounded-full" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <SkeletonBlock className="h-3 w-28" />
          <SkeletonBlock className="h-16 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

const AVATAR_TONES = [
  'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
];
const avatarToneFor = (id: string | null) => AVATAR_TONES[NAME_TONES.indexOf(toneFor(id))] ?? AVATAR_TONES[0];

function Avatar({ initials, id }: { initials: string; id: string | null }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-7 shrink-0 place-items-center rounded-full text-[10px] font-semibold ${avatarToneFor(id)}`}
    >
      {initials.slice(0, 2)}
    </span>
  );
}

function UrgansBubble({ answering, time, children }: { answering: string | null; time?: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand/15 text-brand" aria-hidden="true">
        <Sparkles className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
          <span className="font-semibold text-brand">Chappi</span>
          {answering ? <span className="text-[12px] text-content-tertiary">answering {answering}</span> : null}
          {time ? <span className="font-mono text-[12px] text-content-tertiary">{time}</span> : null}
        </div>
        <div className="mt-1 rounded-xl border border-brand/20 bg-brand/[.06] px-3.5 py-2.5 text-[14.5px] leading-relaxed text-content-primary">
          {children}
        </div>
      </div>
    </div>
  );
}

function ChatRow({
  message,
  userId,
  canModerate,
  busy,
  anyBusy,
  renderText,
  onYes,
  onNo,
  onEdit,
  onDelete,
}: {
  message: TeamChatMessage;
  userId: string | null;
  canModerate: boolean;
  busy: boolean;
  anyBusy: boolean;
  renderText: (content: string, onPrimary: boolean) => ReactNode;
  onYes: () => void;
  onNo: () => void;
  onEdit: (content: string) => Promise<void>;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [menuOpen, setMenuOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A tap anywhere else closes the menu.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [menuOpen]);
  useEffect(() => () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
  }, []);

  if (message.deleted) {
    return <p className="text-center text-[12.5px] italic text-content-tertiary">A message was deleted.</p>;
  }

  if (message.kind === 'change' && message.change) {
    const mine = Boolean(userId) && message.askedBy === userId;
    const pending = message.changeStatus === 'pending';
    const done = message.changeStatus === 'confirmed';
    return (
      <div className={`ml-[38px] overflow-hidden rounded-xl ${GLASS} ${done ? '!border-brand/40' : ''}`}>
        <div className="flex items-start gap-3 p-3.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-bg-hover text-content-secondary" aria-hidden="true">
            <CalendarClock className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-content-primary">{message.change.title}</p>
            {message.change.detail ? <p className="mt-1 text-[13px] text-content-secondary">{message.change.detail}</p> : null}
          </div>
        </div>
        {pending && mine ? (
          <div className="flex gap-2 border-t border-stroke-default p-2.5">
            <button
              type="button"
              onClick={onNo}
              disabled={anyBusy}
              className="motion-focus motion-press inline-flex h-9 flex-1 items-center justify-center rounded-md text-sm font-medium text-content-primary hover:bg-bg-hover disabled:opacity-50"
            >
              {message.change.cancelLabel || 'Not now'}
            </button>
            <button
              type="button"
              onClick={onYes}
              disabled={anyBusy}
              className="motion-focus motion-press inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-md bg-brand text-sm font-medium text-content-inverse shadow hover:bg-brand-hover disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
              {message.change.confirmLabel}
            </button>
          </div>
        ) : (
          <div
            className={`flex items-center gap-2 border-t border-stroke-default px-3.5 py-2.5 text-[12.5px] ${
              done ? 'text-brand' : 'text-content-tertiary'
            }`}
          >
            {done ? <CheckCircle2 className="size-3.5" aria-hidden="true" /> : <Hourglass className="size-3.5" aria-hidden="true" />}
            {changeFootLine(message, userId)}
          </div>
        )}
      </div>
    );
  }

  if (message.authorKind === 'urgans') {
    return (
      <UrgansBubble answering={message.answeringName} time={timeLabel(message.createdAt)}>
        <ReplyText content={message.content} reveal={false} />
      </UrgansBubble>
    );
  }

  const canEdit = message.isOwn;
  const canDelete = message.isOwn || canModerate;
  // On a phone the ⋯ waits for a press and hold on the message (#1504); on a
  // computer it shows on hover or keyboard focus.
  const holdToOpen =
    canEdit || canDelete
      ? {
          onContextMenu: (event: ReactMouseEvent) => {
            if (window.matchMedia('(pointer: coarse)').matches) {
              event.preventDefault();
              setMenuOpen(true);
            }
          },
          onTouchStart: () => {
            if (pressTimer.current) clearTimeout(pressTimer.current);
            pressTimer.current = setTimeout(() => setMenuOpen(true), 500);
          },
          onTouchEnd: () => {
            if (pressTimer.current) clearTimeout(pressTimer.current);
          },
          onTouchMove: () => {
            if (pressTimer.current) clearTimeout(pressTimer.current);
          },
        }
      : {};
  const menuShown = menuOpen
    ? 'opacity-100'
    : 'pointer-events-none opacity-0 md:pointer-events-auto md:group-hover:opacity-100 md:focus-within:opacity-100';
  const menu =
    canEdit || canDelete ? (
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label="Message options"
          aria-expanded={menuOpen}
          className="motion-focus grid size-8 place-items-center rounded-full text-content-tertiary hover:bg-bg-hover"
        >
          <MoreHorizontal className="size-4" aria-hidden="true" />
        </button>
        {menuOpen ? (
          <div
            className={`absolute bottom-full z-20 mb-1 w-32 rounded-lg p-1 shadow-lg ${GLASS} ${message.isOwn ? 'right-0' : 'left-0'}`}
            role="menu"
          >
            {canEdit ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setDraft(message.content);
                  setEditing(true);
                }}
                className="flex min-h-9 w-full items-center gap-2 rounded-md px-2 text-sm text-content-primary hover:bg-bg-hover"
              >
                <Pencil className="size-3.5" aria-hidden="true" />
                Edit
              </button>
            ) : null}
            {canDelete ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete();
                }}
                className="flex min-h-9 w-full items-center gap-2 rounded-md px-2 text-sm text-status-error hover:bg-bg-hover"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                Delete
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    ) : null;

  if (editing) {
    return (
      <div className={`flex flex-col gap-2 ${message.isOwn ? 'items-end' : ''}`}>
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={TEAM_CHAT_MAX_LENGTH}
          rows={2}
          aria-label="Edit message"
          className="motion-focus w-full max-w-[82%] rounded-xl border border-stroke-control bg-bg-surface app-glass px-3 py-2 text-[14.5px] text-content-primary"
        />
        {error ? <p className="text-xs text-status-error">{error}</p> : null}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="motion-focus min-h-9 rounded-md px-3 text-sm text-content-secondary hover:bg-bg-hover"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || !draft.trim()}
            onClick={async () => {
              setSaving(true);
              setError('');
              try {
                await onEdit(draft.trim());
                setEditing(false);
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Could not save the edit.');
              } finally {
                setSaving(false);
              }
            }}
            className="motion-focus motion-press min-h-9 rounded-md bg-brand px-3 text-sm font-medium text-content-inverse disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </div>
    );
  }

  // Yours: on the right, soft green, no face (you know who you are).
  if (message.isOwn) {
    return (
      <div className="group flex flex-col items-end gap-1">
        <div className="flex max-w-[86%] items-end gap-1">
          <span className={`transition-opacity ${menuShown}`}>{menu}</span>
          <div
            {...holdToOpen}
            className="select-none whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-brand/15 px-3.5 py-2.5 text-[14.5px] leading-relaxed text-content-primary md:select-text"
          >
            {renderText(message.content, false)}
          </div>
        </div>
        <div className="font-mono text-[12px] text-content-tertiary">
          {timeLabel(message.createdAt)}
          {message.editedAt ? ' · edited' : ''}
        </div>
      </div>
    );
  }

  // A teammate's: their face, their name and the time, then the words.
  return (
    <div className="group flex items-start gap-2.5">
      <Avatar initials={message.authorInitials} id={message.userId} />
      <div className="min-w-0 flex-1" {...holdToOpen}>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-[13px] font-semibold text-content-primary">{message.authorName}</span>
          <span className="font-mono text-[12px] text-content-tertiary">
            {timeLabel(message.createdAt)}
            {message.editedAt ? ' · edited' : ''}
          </span>
        </div>
        <div className="mt-0.5 select-none whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-content-primary md:select-text">
          {renderText(message.content, false)}
        </div>
      </div>
      <span className={`transition-opacity ${menuShown}`}>{menu}</span>
    </div>
  );
}

type MentionState = { start: number; query: string };

function TeamChatComposer({
  people,
  userId,
  disabled,
  onSend,
}: {
  people: ChatPerson[];
  userId: string | null;
  disabled: boolean;
  onSend: (content: string, askUrgans: boolean) => Promise<void>;
}) {
  const [content, setContent] = useState('');
  const [ask, setAsk] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [mention, setMention] = useState<MentionState | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const listId = useId();

  const options = useMemo(
    () => (mention ? filterMentionOptions([URGANS_PERSON, ...people], mention.query, userId) : []),
    [mention, people, userId]
  );
  const pickerOpen = Boolean(mention && options.length > 0);
  const safeIndex = Math.min(activeIndex, Math.max(0, options.length - 1));
  const tagged = ask || mentionsUrgAns(content);

  const readMention = (text: string, caret: number | null) => {
    const next = caret === null ? null : findMentionQuery(text, caret);
    setMention(next);
    if (!next || next.query !== mention?.query) setActiveIndex(0);
  };

  const pick = (index: number) => {
    const option = options[index];
    if (!option || !mention) return;
    const label = option.kind === 'everyone' ? EVERYONE_TOKEN : option.person.name;
    const caret = textareaRef.current?.selectionStart ?? content.length;
    const next = insertMention(content, mention.start, caret, label);
    setContent(next.text);
    setMention(null);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(next.caret, next.caret);
    });
  };

  const submit = async () => {
    const text = content.trim();
    if (!text || sending || disabled) return;
    setSending(true);
    setError('');
    try {
      const promise = onSend(text, ask);
      setContent('');
      setAsk(false);
      setMention(null);
      await promise;
    } catch (err) {
      setContent(text);
      setError(err instanceof Error ? err.message : 'Could not send the message.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (pickerOpen) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((safeIndex + 1) % options.length);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((safeIndex - 1 + options.length) % options.length);
      } else if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        pick(safeIndex);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setMention(null);
      }
      return;
    }
    // Enter sends on a computer; Shift+Enter is a new line. A phone keeps Enter
    // for a new line and sends with the button.
    if (event.key === 'Enter' && !event.shiftKey && window.matchMedia('(pointer: fine)').matches) {
      event.preventDefault();
      void submit();
    }
  };

  const optionId = (index: number) => `${listId}-option-${index}`;

  return (
    <div className="shrink-0 pb-2">
      <div className="mb-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setAsk((value) => !value);
            textareaRef.current?.focus();
          }}
          aria-pressed={ask}
          className={`motion-focus motion-press inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-medium ${
            ask ? 'bg-brand text-content-inverse' : 'border border-brand/40 bg-brand/10 text-brand'
          }`}
        >
          <Sparkles className="size-3.5" aria-hidden="true" />
          Ask Chappi
        </button>
        <span className="text-[12px] text-content-tertiary">{tagged ? 'Chappi will answer this one.' : 'Type @ to tag someone'}</span>
      </div>
      <div className="relative">
        {pickerOpen ? (
          <ul
            id={listId}
            role="listbox"
            aria-label="People to tag"
            className={`absolute bottom-full left-0 z-50 mb-2 max-h-56 w-full max-w-xs overflow-y-auto rounded-lg p-1 shadow-lg ${GLASS}`}
          >
            {options.map((option, index) => {
              const active = index === safeIndex;
              const isUrgans = option.kind === 'person' && option.person.userId === URGANS_PERSON.userId;
              return (
                <li
                  key={option.kind === 'everyone' ? 'everyone' : option.person.userId}
                  id={optionId(index)}
                  role="option"
                  aria-selected={active}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    pick(index);
                  }}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={`flex min-h-[40px] cursor-pointer flex-col justify-center rounded-md px-3 py-1.5 text-sm text-content-primary ${
                    active ? 'bg-brand/10' : ''
                  }`}
                >
                  <span className="font-medium">
                    {option.kind === 'everyone' ? `@${EVERYONE_TOKEN}` : option.person.name}
                  </span>
                  {option.kind === 'everyone' ? (
                    <span className="text-xs text-content-secondary">Notify everyone here</span>
                  ) : isUrgans ? (
                    <span className="text-xs text-content-secondary">Ask Chappi to help</span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
        <div
          className="flex min-h-[44px] items-end gap-1 rounded-[22px] border border-stroke-control bg-bg-surface app-glass py-1 pl-4 pr-1 shadow-sm focus-within:ring-1 focus-within:ring-brand"
        >
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(event) => {
              setContent(event.target.value);
              readMention(event.target.value, event.target.selectionStart);
            }}
            onSelect={(event) => readMention(event.currentTarget.value, event.currentTarget.selectionStart)}
            onKeyDown={handleKeyDown}
            onBlur={() => setMention(null)}
            maxLength={TEAM_CHAT_MAX_LENGTH}
            rows={1}
            placeholder={ask ? 'Ask Chappi' : 'Message the team'}
            aria-label="Message"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={pickerOpen}
            aria-controls={pickerOpen ? listId : undefined}
            aria-activedescendant={pickerOpen ? optionId(safeIndex) : undefined}
            className="max-h-40 min-h-[36px] min-w-0 flex-1 resize-none bg-transparent py-2 text-[15px] text-content-primary outline-none placeholder:text-content-tertiary"
          />
          <button
            type="button"
            aria-label="Tag someone"
            onClick={() => {
              const el = textareaRef.current;
              const caret = el?.selectionStart ?? content.length;
              const spacer = caret > 0 && !/\s/.test(content[caret - 1] ?? '') ? ' ' : '';
              const next = `${content.slice(0, caret)}${spacer}@${content.slice(caret)}`;
              setContent(next);
              const at = caret + spacer.length + 1;
              requestAnimationFrame(() => {
                el?.focus();
                el?.setSelectionRange(at, at);
                readMention(next, at);
              });
            }}
            className="motion-focus grid size-9 shrink-0 place-items-center rounded-full text-content-tertiary hover:bg-bg-hover"
          >
            <AtSign className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!content.trim() || sending || disabled}
            aria-label={tagged ? 'Send and ask Chappi' : 'Send'}
            className={`motion-focus motion-press grid size-9 shrink-0 place-items-center rounded-full ${
              content.trim() ? 'bg-brand text-content-inverse' : 'bg-bg-hover text-content-tertiary'
            } disabled:opacity-60`}
          >
            {sending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ArrowUp className="size-4" aria-hidden="true" />}
          </button>
        </div>
      </div>
      {error ? (
        <p className="mt-1.5 text-xs text-status-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
