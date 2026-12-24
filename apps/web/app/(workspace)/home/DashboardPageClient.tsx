'use client';

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, CalendarDays } from '@/components/icons';
import { useAuthStore } from '@/lib/auth-store';
import { useReleaseStore } from '@/stores/useReleaseStore';
import { useTaskStore } from '@/stores/useTaskStore';
import { TASK_DONE_STATUS } from '@/lib/execution-types';
import { formatArtistName } from '@/lib/release-execution';
import { SkeletonBlock } from '@/components/loading/SkeletonBlock';
import { useKnownReleaseCount } from '@/components/loading/known-counts';
import { WorkspaceViewLazy } from '@/components/workspace/WorkspaceViewLazy';
import { isArtistPageEnabled } from '@/lib/artist-page';
import { runWhenIdle, shouldBackgroundPrefetch } from '@/lib/connection';
import { SWIPE_NAV_MEDIA_QUERY } from '@/lib/swipe-nav';
import { useArtistRosterStore } from '@/stores/useArtistRosterStore';
import { useSwipeNav } from '@/stores/useSwipeNavStore';

// Three screens share this address and a visit shows one, so each is its own
// download (#1786): a drop, Home on a computer, and Home on a phone (drawn by
// the phone frame, not here).
const loadArtists = () => import('../artistes/ArtistsPageClient');
// No `loading` on purpose: the page's own boundary (WorkspaceFrame) keeps the
// screen it already shows until this arrives, instead of a blank page.
const ArtistsPageClient = dynamic(loadArtists);

// Ask for the right one as soon as this file runs, before React draws the page.
// Best effort: the screen asks again if this fails.
if (typeof window !== 'undefined' && window.location.pathname === '/home') {
  if (new URLSearchParams(window.location.search).get('release')) WorkspaceViewLazy.preload();
  else if (!window.matchMedia?.(SWIPE_NAV_MEDIA_QUERY).matches) loadArtists().catch(() => undefined);
}

// Feature flag — when 'true', /home renders the consolidated workspace
// (releases + tasks side by side) in place of the legacy greeting/cards layout.
// NEXT_PUBLIC_ prefix so the value is inlined at build time. No route is moved;
// the swap is component-level. Flag stays off in prod until the workspace is
// validated; flip via .env.local for dev preview.
const WORKSPACE_ENABLED = process.env.NEXT_PUBLIC_FEATURE_WORKSPACE === 'true';

// Null for a dateless release so the caller omits the line — matching
// WorkspaceReleaseCard (2026-08-09). Kept in sync even though this legacy
// layout is dark in production, so the documented revert path doesn't
// resurrect the old placeholder.
function formatDate(value: string | null): string | null {
  if (!value) return null;
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(parsed);
}

// The Rollouts list is off (Oct 30, 2026, founder: "disable rollouts").
// /home is now Home, the artist list, and a rollout opens from its
// artist's page at /home?release=<id>, which is unchanged. A build without
// the artist page keeps the old list, the only list it has.
export default function DashboardPage() {
  const releaseId = useSearchParams().get('release');
  const phoneFrame = useSwipeNav();
  // The page is running, so the server's first-frame rollout skeleton (see
  // app/dashboard/loading.tsx) has done its job. Clear its mark so a later
  // in-app visit that shows the fallback again never draws a rollout on Home.
  useEffect(() => {
    document.documentElement.removeAttribute('data-dash-release');
  }, []);
  // The next tap is often a drop, so have its code ready (HomeTabPane does the
  // same on a phone).
  useEffect(() => {
    if (releaseId || phoneFrame) return;
    return runWhenIdle(() => {
      if (shouldBackgroundPrefetch()) WorkspaceViewLazy.preload();
    });
  }, [releaseId, phoneFrame]);
  if (WORKSPACE_ENABLED && !releaseId && isArtistPageEnabled()) {
    return phoneFrame ? <PhoneHomeWarmup /> : <ArtistsPageClient />;
  }
  if (WORKSPACE_ENABLED) {
    return <WorkspaceViewLazy />;
  }
  return <LegacyDashboard />;
}

/** On a phone the frame draws Home itself and this page is never seen. Until the
 *  frame arrives, ask for Home's work and artists so they land with it. */
function PhoneHomeWarmup() {
  const loadCommandCenter = useReleaseStore((state) => state.loadCommandCenter);
  const loadRoster = useArtistRosterStore((state) => state.load);
  useEffect(() => {
    void loadCommandCenter();
    void loadRoster();
  }, [loadCommandCenter, loadRoster]);
  return null;
}

// LegacyDashboard's own loading shape (2026-08-04) — it used to reuse
// `WorkspaceSkeleton` (built for the two-pane workspace's very different
// layout: release grid + a scoped tasks panel with its own pill row), which
// never matched this page's actual shape (greeting → release-card grid →
// due-soon list). Effectively dead in production today (`WORKSPACE_ENABLED`
// is a build-time constant, and the flag has been on since the 2026-06-01
// deploy — see CLAUDE.md), but it's kept as the documented one-line revert
// path, so its skeleton should still be accurate if that revert is ever used.
function LegacyDashboardSkeleton() {
  const knownCount = useKnownReleaseCount();
  return (
    <div className="text-content-primary" aria-hidden="true">
      <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-10 sm:px-6">
        <div className="space-y-2">
          <SkeletonBlock className="h-7 w-56" />
          <SkeletonBlock className="h-3.5 w-40" />
        </div>

        <div className="mt-8">
          <SkeletonBlock className="h-2.5 w-16" />
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: knownCount }).map((_, index) => (
              <div key={`legacy-card-${index}`} className="border border-stroke-default bg-bg-surface p-5">
                <SkeletonBlock className="h-2.5 w-20" />
                <SkeletonBlock className="mt-2 h-5 w-3/4" />
                <SkeletonBlock className="mt-3 h-3 w-40" />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8">
          <SkeletonBlock className="h-2.5 w-16" />
          <div className="mt-3 space-y-1">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={`legacy-task-${index}`}
                className="flex items-center justify-between border border-stroke-default bg-bg-surface px-4 py-3"
              >
                <SkeletonBlock className="h-3 w-48" />
                <SkeletonBlock className="h-3 w-16" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function LegacyDashboard() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuthStore();
  const { releases, isInitialLoading, error, loadCommandCenter } = useReleaseStore();
  const tasks = useTaskStore((s) => s.tasks);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    void loadCommandCenter();
  }, [authLoading, loadCommandCenter, router, user]);

  // ONE skeleton, rendered here (no route-segment Suspense fallback). SSR
  // serializes this into HTML; hydration is a no-op reconciliation — no
  // shimmer restart, no blank gap.
  if (authLoading || isInitialLoading) {
    return <LegacyDashboardSkeleton />;
  }

  const greeting = user?.name ? `Welcome back, ${user.name.split(' ')[0]}` : 'Welcome back';

  const dueSoonTasks = tasks
    .filter((t) => t.status !== TASK_DONE_STATUS && t.status !== 'cancelled' && t.dueDate)
    .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime())
    .slice(0, 5);

  return (
    <div className="text-content-primary">
      <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-10 sm:px-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-content-primary sm:text-3xl">
            {greeting}
          </h1>
          <p className="mt-1 text-sm text-content-secondary">
            {releases.length === 0
              ? 'Create your first drop to get started.'
              : `${releases.length} active drop${releases.length === 1 ? '' : 's'}`}
          </p>
        </div>

        {error ? (
          <div role="alert" className="mt-6 flex items-start gap-3 border border-status-error/30 bg-status-error/10 p-4 text-sm text-status-error">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{error}</p>
          </div>
        ) : null}

        {releases.length > 0 ? (
          <section className="mt-8">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-content-tertiary">Drops</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {releases.map((release) => {
                const releaseTasks = tasks.filter((t) => t.releaseId === release.id);
                const doneTasks = releaseTasks.filter((t) => t.status === TASK_DONE_STATUS);

                return (
                  <Link
                    key={release.id}
                    href={`/drops/${release.id}`}
                    className="group border border-stroke-default bg-bg-surface p-5 transition-colors hover:border-stroke-strong hover:bg-bg-hover"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-content-tertiary">
                      {formatArtistName(release.artistName)}
                    </p>
                    <h3 className="mt-1 font-display text-lg font-semibold text-content-primary group-hover:text-brand">
                      {release.title}
                    </h3>
                    <div className="mt-3 flex items-center gap-4 text-xs text-content-secondary">
                      {/* Icon and date drop together for a dateless release —
                          a lone calendar glyph would read as a broken value. */}
                      {formatDate(release.releaseDate) ? (
                        <span className="flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5 text-content-tertiary" />
                          {formatDate(release.releaseDate)}
                        </span>
                      ) : null}
                      <span>
                        {doneTasks.length} of {releaseTasks.length} tasks done
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}

        {dueSoonTasks.length > 0 ? (
          <section className="mt-8">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-content-tertiary">Due soon</h2>
            <div className="mt-3 space-y-1">
              {dueSoonTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between border border-stroke-default bg-bg-surface px-4 py-3 text-sm"
                >
                  <span className="truncate text-content-primary">{task.title}</span>
                  <span className="shrink-0 pl-4 text-xs text-content-tertiary">
                    {formatDate(task.dueDate ?? null)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
