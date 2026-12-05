'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from '@/components/icons';
import { supabase } from '@/lib/supabase/client';
import { useAuthStore } from '@/lib/auth-store';
import { useReleaseStore } from '@/stores/useReleaseStore';
import { useTaskStore } from '@/stores/useTaskStore';
import { SALES_CONTACT_EMAIL } from '@urganize/pricing';
import { ProfileFace } from '@/components/shared/ProfileFace';
import { WorkRequestSheet } from '@/components/directory/WorkRequestSheet';
import { MarketplaceSkeleton } from '@/components/marketplace/MarketplaceSkeleton';
import { isProfileType, type ProfileType } from '@/lib/directory-profile-type';
import type { DirectoryEntry } from '@/lib/directory-search';
import type { BrowsablePlaylist } from '@/types/pitching';
import {
  MARKETPLACE_CATEGORIES,
  buildMarketplaceItems,
  filterMarketplaceItems,
  marketplaceBookHref,
  marketplaceBookLabel,
  marketplaceCategoryLabel,
  marketplaceNeedLines,
  marketplaceServiceLine,
  pickMarketplaceNeed,
  type MarketplaceCategoryKey,
  type MarketplaceItem,
} from '@/lib/marketplace';

/**
 * The Marketplace (#1546, founder approved docs/mocks/marketplace v2).
 *
 * Two views on one page: the list (search, chips, the one thing your rollout
 * needs, then rows) and a service (who, one sentence, which rollout, one
 * button). Booking hands off to a page the team already uses, which is the
 * whole design: see lib/marketplace.ts.
 */

const DIRECTORY_ENABLED = process.env.NEXT_PUBLIC_FEATURE_DIRECTORY === 'true';
const PITCHING_ENABLED = process.env.NEXT_PUBLIC_FEATURE_PITCHING === 'true';

const CARD = 'rounded-xl border border-stroke-subtle bg-bg-surface/70';
const FIELD =
  'motion-focus h-[46px] w-full rounded-[14px] border border-stroke-control bg-bg-surface px-4 text-[15px] text-content-primary placeholder:text-content-tertiary';
const PRIMARY =
  'motion-focus motion-press inline-flex min-h-11 items-center justify-center rounded-full bg-content-primary px-5 text-sm font-semibold text-content-inverse transition-colors hover:bg-content-primary/90';
const OUTLINE =
  'motion-focus motion-press inline-flex min-h-9 items-center justify-center rounded-full border border-stroke-control px-3.5 text-[13px] font-semibold text-content-primary hover:bg-bg-hover';

export function MarketplacePageClient() {
  const router = useRouter();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const releases = useReleaseStore((state) => state.releases);
  const loadCommandCenter = useReleaseStore((state) => state.loadCommandCenter);
  const tasks = useTaskStore((state) => state.tasks);

  const [people, setPeople] = useState<DirectoryEntry[]>([]);
  const [playlists, setPlaylists] = useState<BrowsablePlaylist[]>([]);
  const [viewerType, setViewerType] = useState<ProfileType | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [category, setCategory] = useState<MarketplaceCategoryKey>('all');
  const [query, setQuery] = useState('');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [chosenReleaseId, setChosenReleaseId] = useState('');
  const [asking, setAsking] = useState<MarketplaceItem | null>(null);
  const [sent, setSent] = useState('');

  useEffect(() => {
    if (!DIRECTORY_ENABLED && !PITCHING_ENABLED) {
      router.replace('/dashboard');
      return;
    }
    void loadCommandCenter();

    let cancelled = false;
    const load = async () => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      const headers = { Authorization: `Bearer ${token}` };
      // Each source stands on its own: a failed one leaves its rows out, never
      // the page. Only both failing is an error worth saying.
      const read = async (url: string, on: boolean) => {
        if (!on) return { ok: true, body: {} as Record<string, unknown> };
        try {
          const response = await fetch(url, { headers, cache: 'no-store' });
          const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
          return { ok: response.ok, body };
        } catch {
          return { ok: false, body: {} as Record<string, unknown> };
        }
      };
      const [directory, browse] = await Promise.all([
        read('/api/directory', DIRECTORY_ENABLED),
        read('/api/pitching/playlists', PITCHING_ENABLED),
      ]);
      if (cancelled) return;
      if (directory.ok && Array.isArray(directory.body.people)) setPeople(directory.body.people as DirectoryEntry[]);
      if (directory.ok && isProfileType(directory.body.viewerType)) setViewerType(directory.body.viewerType);
      if (browse.ok && Array.isArray(browse.body.playlists)) setPlaylists(browse.body.playlists as BrowsablePlaylist[]);
      if (!directory.ok && !browse.ok) setError('Could not open the Marketplace. Check your connection and try again.');
      setLoaded(true);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [loadCommandCenter, router]);

  const items = useMemo(
    () => buildMarketplaceItems({ people: people.filter((entry) => entry.userId !== userId), playlists, viewerType }),
    [people, playlists, viewerType, userId]
  );
  const shown = useMemo(() => filterMarketplaceItems(items, category, query), [items, category, query]);

  // Rollouts a booking can be for: not archived, soonest release day first.
  const rolloutOptions = useMemo(
    () =>
      releases
        .filter((release) => release.status !== 'archived')
        .slice()
        .sort((a, b) => (a.releaseDate ?? '9999').localeCompare(b.releaseDate ?? '9999')),
    [releases]
  );

  const need = useMemo(() => pickMarketplaceNeed(releases, tasks, userId), [releases, tasks, userId]);
  const needCount = need ? filterMarketplaceItems(items, need.category, '').length : 0;

  const open = openKey ? items.find((item) => item.key === openKey) ?? null : null;
  // The chosen rollout, else the one the needs row is about, else the soonest.
  const releaseId =
    (chosenReleaseId && rolloutOptions.some((release) => release.id === chosenReleaseId) && chosenReleaseId) ||
    (need && rolloutOptions.some((release) => release.id === need.releaseId) ? need.releaseId : '') ||
    rolloutOptions[0]?.id ||
    '';

  const book = (item: MarketplaceItem) => {
    if (!releaseId) return;
    const href = marketplaceBookHref(item, releaseId);
    if (href) router.push(href);
    else setAsking(item);
  };

  const askSheet =
    asking && asking.kind === 'person' ? (
      <WorkRequestSheet
        person={{ userId: asking.userId, displayName: asking.name }}
        defaultRole={asking.primaryRole}
        releaseId={releaseId || null}
        onClose={() => setAsking(null)}
        onSent={(message) => {
          setAsking(null);
          setSent(message);
          setOpenKey(null);
        }}
      />
    ) : null;

  if (!loaded && !error) return <MarketplaceSkeleton />;

  if (open) {
    return (
      <div className="mx-auto w-full max-w-xl pb-12 pt-5 sm:pt-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setOpenKey(null)}
            aria-label="Back to the Marketplace"
            className="motion-focus motion-press grid h-10 w-10 shrink-0 place-items-center rounded-full border border-stroke-default bg-bg-surface text-content-secondary hover:text-content-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <p className="text-[13px] text-content-secondary">{marketplaceCategoryLabel(open.categories[0] ?? 'all')}</p>
        </div>

        <section className={`${CARD} mt-4 flex flex-col gap-6 p-5 sm:p-6`}>
          <div className="flex items-center gap-3">
            <ProfileFace name={open.name} photoUrl={open.photoUrl} size={48} />
            <div className="min-w-0">
              <h1 className="font-display text-[22px] font-semibold leading-tight text-content-primary">{open.name}</h1>
              <p className="truncate text-[13px] text-content-secondary">{open.what}</p>
            </div>
          </div>
          <p className="text-[15px] leading-relaxed text-content-secondary">{marketplaceServiceLine(open)}</p>
          {rolloutOptions.length > 0 ? (
            <>
              <label className="flex flex-col gap-2">
                <span className="text-[15px] font-medium text-content-primary">For which rollout?</span>
                <select
                  value={releaseId}
                  onChange={(event) => setChosenReleaseId(event.target.value)}
                  className={FIELD}
                >
                  {rolloutOptions.map((release) => (
                    <option key={release.id} value={release.id}>
                      {release.artistName ? `${release.title} · ${release.artistName}` : release.title}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={() => book(open)} className={`${PRIMARY} w-full sm:w-auto sm:self-start`}>
                {marketplaceBookLabel(open)}
              </button>
            </>
          ) : (
            <p className="text-[15px] text-content-secondary">Start a rollout first, then book for it here.</p>
          )}
        </section>
        {askSheet}
      </div>
    );
  }

  const label = marketplaceCategoryLabel(category);

  return (
    <div className="mx-auto w-full max-w-3xl pb-12 pt-5 sm:pt-6">
      <h1 className="font-display text-[26px] font-semibold leading-tight text-content-primary">Marketplace</h1>
      <p className="mt-1 text-[15px] leading-relaxed text-content-secondary">People and services to get your music out.</p>

      {error ? (
        <p role="alert" className="mt-6 text-sm text-status-error">
          {error}
        </p>
      ) : (
        <>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search mastering, PR, distribution"
            aria-label="Search the Marketplace"
            className={`${FIELD} mt-6 sm:max-w-md`}
          />

          <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Category">
            {MARKETPLACE_CATEGORIES.map((entry) => {
              const on = category === entry.key;
              return (
                <button
                  key={entry.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setCategory(entry.key)}
                  className={`hit-44 relative motion-focus shrink-0 rounded-full border px-3.5 py-2 text-[13px] font-bold ${
                    on
                      ? 'border-transparent bg-content-primary text-content-inverse'
                      : 'border-stroke-default text-content-secondary hover:text-content-primary'
                  }`}
                >
                  {entry.label}
                </button>
              );
            })}
          </div>

          {need && category === 'all' && !query.trim() ? (
            <div className={`${CARD} mt-5 flex items-center justify-between gap-3 px-4 py-3`}>
              <div className="min-w-0">
                <p className="text-[15px] font-medium text-content-primary">{marketplaceNeedLines(need, needCount).title}</p>
                <p className="text-[13px] text-content-secondary">{marketplaceNeedLines(need, needCount).detail}</p>
              </div>
              {needCount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setChosenReleaseId(need.releaseId);
                    setCategory(need.category);
                  }}
                  className={OUTLINE}
                >
                  See them
                </button>
              ) : null}
            </div>
          ) : null}

          {sent ? (
            <p role="status" className="mt-4 rounded-lg border border-brand/30 bg-brand/10 px-3 py-2 text-sm text-content-primary">
              {sent}
            </p>
          ) : null}

          {shown.length === 0 ? (
            <section className={`${CARD} mt-5 flex flex-col gap-4 p-5`}>
              <div className="flex flex-col gap-1.5">
                <h2 className="text-[17px] font-semibold text-content-primary">
                  {query.trim() ? 'Nothing matches that yet' : `No ${label} here yet`}
                </h2>
                <p className="text-[15px] leading-relaxed text-content-secondary">Tell us what you need and we will find someone.</p>
              </div>
              <a
                href={`mailto:${SALES_CONTACT_EMAIL}?subject=${encodeURIComponent(`Marketplace: ${query.trim() || label}`)}`}
                className={`${OUTLINE} self-start`}
              >
                Tell us
              </a>
            </section>
          ) : (
            <ul className="mt-5 grid gap-2 sm:grid-cols-2">
              {shown.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => {
                      setSent('');
                      setOpenKey(item.key);
                    }}
                    className={`${CARD} motion-focus motion-press flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-bg-hover`}
                  >
                    <ProfileFace name={item.name} photoUrl={item.photoUrl} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium text-content-primary">{item.name}</span>
                      <span className="block truncate text-[13px] text-content-secondary">{item.what}</span>
                    </span>
                    <span className="shrink-0 text-right text-[13px] tabular-nums text-content-secondary">{item.aside}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {askSheet}
    </div>
  );
}
