'use client';

import { useEffect, useId, useState } from 'react';
import { Loader2, Sparkles } from '@/components/icons';
import { supabase } from '@/lib/supabase/client';
import { isPlaybooksEnabled, PLAYBOOK_AREA_LABELS } from '@/lib/playbooks';
import type { Lesson } from '@/lib/playbook-lessons';

/**
 * "Suggested lesson" (#1477, mock screen 4). A week after a rollout's release
 * day the AI offers one lesson from what happened on it, above the chat box.
 * The team saves it (the AI then uses it in their answers) or says not now.
 * Sharing with Urganize is off until the box is ticked, and then only a copy
 * with names and numbers removed is sent.
 *
 * Asked once per page load (a module-level cache), so moving between chat
 * surfaces does not ask again. Renders nothing until there is a lesson, and
 * nothing at all when the playbooks flag is off.
 */

type Fetched = { lesson: Lesson | null } | null;
let cached: Promise<Fetched> | null = null;
const answered = new Set<string>();

async function authHeaders(): Promise<Record<string, string> | null> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : null;
}

function loadLesson(): Promise<Fetched> {
  cached ??= (async () => {
    const headers = await authHeaders();
    if (!headers) return null;
    const response = await fetch('/api/urgans/playbooks/lessons', { headers }).catch(() => null);
    if (!response?.ok) return null;
    return (await response.json().catch(() => null)) as Fetched;
  })();
  return cached;
}

export function PlaybookLessonCard() {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState<'save' | 'dismiss' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const shareId = useId();

  useEffect(() => {
    if (!isPlaybooksEnabled()) return;
    let live = true;
    void loadLesson().then((result) => {
      const found = result?.lesson ?? null;
      if (live && found && !answered.has(found.id)) setLesson(found);
    });
    return () => {
      live = false;
    };
  }, []);

  if (!lesson) return null;

  const decide = async (action: 'save' | 'dismiss') => {
    setBusy(action);
    setError(null);
    const headers = await authHeaders();
    const response = headers
      ? await fetch(`/api/urgans/playbooks/lessons/${lesson.id}`, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify(action === 'save' ? { action, share } : { action }),
        }).catch(() => null)
      : null;
    setBusy(null);
    if (!response?.ok) {
      setError('Could not save that. Try again.');
      return;
    }
    answered.add(lesson.id);
    if (action === 'dismiss') {
      setLesson(null);
      return;
    }
    setDone(share ? 'Saved, and shared with names and numbers removed.' : 'Saved. The AI will use it in your answers.');
    window.setTimeout(() => setLesson(null), 2500);
  };

  return (
    <section
      aria-label="Suggested lesson"
      className="mb-3 rounded-2xl border border-stroke-default bg-bg-surface p-4 text-left"
    >
      <p className="text-sm text-content-secondary">
        <span className="font-medium text-content-primary">{lesson.releaseTitle}</span> came out a week or more ago.
        Here is one thing worth remembering.
      </p>
      <div className="mt-3 rounded-xl border border-stroke-subtle bg-bg-base p-3">
        <p className="flex items-center gap-1.5 text-xs font-medium text-content-tertiary">
          <Sparkles className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          Suggested lesson · {PLAYBOOK_AREA_LABELS[lesson.area]}
        </p>
        <p className="mt-1.5 text-[15px] font-semibold text-content-primary">{lesson.title}</p>
        {lesson.body ? <p className="mt-1 text-sm text-content-secondary">{lesson.body}</p> : null}
      </div>

      {done ? (
        <p role="status" className="mt-3 text-sm text-content-secondary">
          {done}
        </p>
      ) : (
        <>
          <label htmlFor={shareId} className="mt-3 flex cursor-pointer items-start gap-2 text-sm text-content-secondary">
            <input
              id={shareId}
              type="checkbox"
              checked={share}
              onChange={(event) => setShare(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-stroke-control accent-brand"
            />
            Also share with Urganize, with no names or numbers, so it can help other teams
          </label>
          {error ? (
            <p role="alert" className="mt-2 text-sm text-status-error">
              {error}
            </p>
          ) : null}
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void decide('dismiss')}
              className="inline-flex h-10 items-center rounded-full px-4 text-sm font-medium text-content-secondary hover:bg-bg-elevated disabled:opacity-60"
            >
              {busy === 'dismiss' ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              Not now
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void decide('save')}
              className="inline-flex h-10 items-center rounded-full bg-brand px-4 text-sm font-medium text-content-inverse hover:bg-brand/90 disabled:opacity-60"
            >
              {busy === 'save' ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              Save lesson
            </button>
          </div>
        </>
      )}
    </section>
  );
}
