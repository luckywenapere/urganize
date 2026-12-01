'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Plus } from '@/components/icons';
import { ACCESS_COPY } from '@/lib/feedback/rules';
import { countNewSince, feedbackApi, type ProjectSummary } from '@/lib/feedback/client';

/** Where this browser last opened each project, for the "new" count. */
export const FEEDBACK_SEEN_KEY = 'urganize.feedback.seen';

export function readSeen(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(FEEDBACK_SEEN_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function markSeen(projectId: string) {
  try {
    const all = readSeen();
    all[projectId] = new Date().toISOString();
    window.localStorage.setItem(FEEDBACK_SEEN_KEY, JSON.stringify(all));
  } catch {
    // Storage off: the count just stays.
  }
}

export function feedbackProjectHref(artistId: string, projectId: string) {
  return `/dashboard/${artistId}/feedback/${projectId}`;
}

/**
 * "Get feedback" on the artist (#1460): the private projects this artist has
 * shared for honest ears, with a count of what came in since you last looked.
 */
export function FeedbackProjectsSection({ artistId, artistName }: { artistId: string; artistName: string }) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [seen, setSeen] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [naming, setNaming] = useState(false);
  const [title, setTitle] = useState('');

  useEffect(() => {
    let live = true;
    setSeen(readSeen());
    feedbackApi
      .list(artistId)
      .then((list) => live && setProjects(list))
      .catch((err) => {
        if (!live) return;
        setProjects([]);
        setError(err instanceof Error ? err.message : 'Could not load the projects.');
      });
    return () => {
      live = false;
    };
  }, [artistId]);

  const create = async () => {
    setCreating(true);
    setError(null);
    try {
      const id = await feedbackApi.create(artistId, title.trim() || 'Untitled project');
      router.push(feedbackProjectHref(artistId, id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the project.');
      setCreating(false);
    }
  };

  return (
    <section aria-labelledby="feedback-title" className="mt-8 rounded-2xl border border-stroke-default bg-bg-surface px-4 pb-4 pt-3 lg:mt-4 lg:px-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="feedback-title" className="font-display text-lg text-content-primary">
          Get feedback
        </h2>
        <span className="text-[12px] text-content-tertiary">Private links, honest ears</span>
      </div>
      <p className="mt-1 text-[13px] text-content-secondary">
        Share songs that are not out yet and see who listened, where they stopped and what they thought.
      </p>

      {projects === null ? (
        <div className="mt-3 space-y-2" aria-busy="true">
          <div className="h-14 animate-pulse rounded-xl bg-bg-base" />
          <div className="h-14 animate-pulse rounded-xl bg-bg-base" />
        </div>
      ) : (
        <ul className="mt-3 space-y-1">
          {projects.map((project) => {
            const fresh = countNewSince(project.feedbackTimes, seen[project.id] ?? null);
            return (
              <li key={project.id}>
                <Link
                  href={feedbackProjectHref(artistId, project.id)}
                  className="motion-focus -mx-2 flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 hover:bg-bg-hover"
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-brand/10 font-display text-lg text-brand">
                    {project.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- a short signed link the optimizer must not cache
                      <img src={project.coverUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      (project.title[0] || '?').toUpperCase()
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[15px] font-semibold text-content-primary">{project.title}</span>
                      {fresh > 0 ? (
                        <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-content-inverse">
                          {fresh > 98 ? '99+' : fresh} new
                        </span>
                      ) : null}
                    </span>
                    <span className="block truncate text-[12px] text-content-secondary">
                      {project.trackCount} {project.trackCount === 1 ? 'track' : 'tracks'} · {ACCESS_COPY[project.access].title}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {projects !== null && projects.length === 0 && !naming ? (
        <p className="mt-1 text-[13px] text-content-tertiary">Nothing shared yet. Start with one song.</p>
      ) : null}

      {naming ? (
        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <label htmlFor="feedback-new-title" className="sr-only">
            Project name
          </label>
          <input
            id="feedback-new-title"
            autoFocus
            value={title}
            maxLength={160}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={`A song or EP by ${artistName}`}
            className="h-11 min-w-0 flex-1 rounded-full border border-stroke-control bg-bg-base px-4 text-[16px] text-content-primary placeholder:text-content-tertiary sm:text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={creating}
              className="motion-press inline-flex h-11 items-center gap-2 rounded-full bg-brand px-4 text-[14px] font-semibold text-content-inverse disabled:opacity-60"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              Start
            </button>
            <button
              type="button"
              onClick={() => setNaming(false)}
              className="motion-press h-11 rounded-full px-3 text-[14px] text-content-secondary hover:bg-bg-hover"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setNaming(true)}
          className="motion-focus motion-press mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-stroke-strong px-3.5 text-[13px] font-semibold text-content-primary hover:bg-bg-hover"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New project
        </button>
      )}

      {error ? (
        <p role="alert" className="mt-2 text-[13px] text-status-error">
          {error}
        </p>
      ) : null}
    </section>
  );
}
