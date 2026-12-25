'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, ExternalLink } from '@/components/icons';
import { supabase } from '@/lib/supabase/client';
import { useAuthStore } from '@/lib/auth-store';
import { useReleaseStore } from '@/stores/useReleaseStore';
import { useTaskStore } from '@/stores/useTaskStore';
import { ProfileFace, profileInitials } from '@/components/shared/ProfileFace';
import { WorkRequestSheet } from '@/components/directory/WorkRequestSheet';
import { InviteSheet } from '@/components/directory/DirectoryInvites';
import { CrewSkeleton } from '@/components/crew/CrewSkeleton';
import { useOpenSettings } from '@/components/settings/useOpenSettings';
import { isProfileType, type ProfileType } from '@/lib/directory-profile-type';
import { DIRECTORY_INVITE_DAILY_LIMIT } from '@/lib/directory-invites';
import { DIRECTORY_SETTINGS_ANCHOR } from '@/lib/person-profile';
import type { DirectoryRole } from '@/lib/directory-roles';
import type { DirectoryEntry } from '@/lib/directory-search';
import type { PersonLink } from '@/types/directory';
import type { BrowsablePlaylist } from '@/types/pitching';
import {
  DISTRIBUTION_LINE,
  buildCrewItems,
  crewActionHref,
  crewActionLabel,
  crewCategoryLabel,
  crewChips,
  crewHeadLine,
  crewNeedLines,
  crewRolloutChoice,
  filterCrewItems,
  pickCrewNeed,
  playlistFollowers,
  playlistListenLink,
  type CrewCategoryKey,
  type CrewItem,
} from '@/lib/crew';

/**
 * Crew (#1546, founder approved docs/mocks/marketplace v4).
 *
 * Two views on one page: the list (role chips, what your rollout needs, then
 * people as cards with their faces, then two ways to grow the list) and one
 * person, curator or partner (who, their proof, one ask for this rollout).
 * Asking hands off to a page the team already uses: see lib/crew.ts.
 */

const DIRECTORY_ENABLED = process.env.NEXT_PUBLIC_FEATURE_DIRECTORY === 'true';
const PITCHING_ENABLED = process.env.NEXT_PUBLIC_FEATURE_PITCHING === 'true';

const CARD = 'surface-glass rounded-xl';
const FIELD =
  'motion-focus h-[46px] w-full rounded-[14px] border border-stroke-control bg-bg-surface px-4 text-body text-content-primary';
const PRIMARY =
  'motion-focus motion-press inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-content-inverse transition-colors hover:bg-brand-hover';
const OUTLINE =
  'motion-focus motion-press inline-flex min-h-9 items-center justify-center gap-2 rounded-full border border-stroke-control px-3.5 text-small font-semibold text-content-primary hover:bg-bg-hover';
const TEXT_LINK = 'motion-focus font-semibold text-brand underline underline-offset-4';

type About = { bio: string | null; links: PersonLink[] };

const authHeaders = async (): Promise<Record<string, string> | null> => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : null;
};

/** A card's square: their photo, a flat initials tile without one, a dark tile for the partner. */
function CardFace({ item }: { item: CrewItem }) {
  if (item.kind === 'distribution') {
    return (
      <span className="absolute inset-0 grid place-items-center bg-content-primary text-title-phone font-bold text-content-inverse">
        {profileInitials(item.name)}
      </span>
    );
  }
  return <ProfileFace name={item.name} photoUrl={item.photoUrl} />;
}

export function CrewPageClient() {
  const router = useRouter();
  const openSettings = useOpenSettings();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const releases = useReleaseStore((state) => state.releases);
  const loadCommandCenter = useReleaseStore((state) => state.loadCommandCenter);
  const tasks = useTaskStore((state) => state.tasks);

  const [people, setPeople] = useState<DirectoryEntry[]>([]);
  const [playlists, setPlaylists] = useState<BrowsablePlaylist[]>([]);
  const [viewerType, setViewerType] = useState<ProfileType | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [category, setCategory] = useState<CrewCategoryKey>('all');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [chosenReleaseId, setChosenReleaseId] = useState('');
  const [asking, setAsking] = useState<Extract<CrewItem, { kind: 'person' }> | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [about, setAbout] = useState<Record<string, About | 'loading' | 'none'>>({});
  const [inviting, setInviting] = useState<{ role?: DirectoryRole; remaining: number } | null>(null);

  useEffect(() => {
    if (!DIRECTORY_ENABLED && !PITCHING_ENABLED) {
      router.replace('/home');
      return;
    }
    void loadCommandCenter();

    let cancelled = false;
    const load = async () => {
      const headers = await authHeaders();
      if (!headers) return;
      // Each source stands on its own: a failed one leaves its cards out, never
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
      if (!directory.ok && !browse.ok) setError('Could not open Crew. Check your connection and try again.');
      setLoaded(true);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [loadCommandCenter, router]);

  const items = useMemo(
    () => buildCrewItems({ people: people.filter((entry) => entry.userId !== userId), playlists, viewerType }),
    [people, playlists, viewerType, userId]
  );
  const chips = useMemo(() => crewChips(items), [items]);
  // A chip that stops existing (its last person left) falls back to All.
  const activeCategory = chips.includes(category) ? category : 'all';
  const shown = useMemo(() => filterCrewItems(items, activeCategory), [items, activeCategory]);

  // Rollouts an ask can be for: not archived, soonest release day first.
  const rolloutOptions = useMemo(
    () =>
      releases
        .filter((release) => release.status !== 'archived')
        .slice()
        .sort((a, b) => (a.releaseDate ?? '9999').localeCompare(b.releaseDate ?? '9999')),
    [releases]
  );

  const need = useMemo(() => pickCrewNeed(releases, tasks, userId), [releases, tasks, userId]);
  const needMatches = need ? filterCrewItems(items, need.category) : [];
  const needLines = need ? crewNeedLines(need, needMatches.length) : null;

  const open = openKey ? items.find((item) => item.key === openKey) ?? null : null;
  // The chosen rollout, else the one the needs card is about, else the soonest.
  const releaseId =
    (chosenReleaseId && rolloutOptions.some((release) => release.id === chosenReleaseId) && chosenReleaseId) ||
    (need && rolloutOptions.some((release) => release.id === need.releaseId) ? need.releaseId : '') ||
    rolloutOptions[0]?.id ||
    '';
  const release = rolloutOptions.find((entry) => entry.id === releaseId) ?? null;

  // A person's About and links are read when their page is opened, never on
  // the list (the directory list carries no bio on purpose).
  const loadAbout = (id: string) => {
    if (about[id]) return;
    setAbout((current) => ({ ...current, [id]: 'loading' }));
    void (async () => {
      try {
        const headers = await authHeaders();
        const response = headers ? await fetch(`/api/directory/people/${encodeURIComponent(id)}`, { headers, cache: 'no-store' }) : null;
        const body = response?.ok ? ((await response.json()) as About) : null;
        setAbout((current) => ({ ...current, [id]: body && (body.bio || body.links?.length) ? body : 'none' }));
      } catch {
        setAbout((current) => ({ ...current, [id]: 'none' }));
      }
    })();
  };

  const openItem = (item: CrewItem) => {
    setOpenKey(item.key);
    if (item.kind === 'person') loadAbout(item.userId);
  };

  const openInvite = async (role?: DirectoryRole) => {
    // The server holds the daily limit; this read only lets the sheet say so.
    let remaining = DIRECTORY_INVITE_DAILY_LIMIT;
    try {
      const headers = await authHeaders();
      const response = headers ? await fetch('/api/directory/invites', { headers, cache: 'no-store' }) : null;
      const body = response?.ok ? ((await response.json()) as { ready?: boolean; dailyLimit?: number; sentToday?: number }) : null;
      if (body?.ready && typeof body.dailyLimit === 'number' && typeof body.sentToday === 'number') {
        remaining = Math.max(0, body.dailyLimit - body.sentToday);
      }
    } catch {
      // Keep the default: the server still refuses past the limit.
    }
    setInviting({ role, remaining });
  };

  const act = (item: CrewItem) => {
    if (!releaseId) return;
    const href = crewActionHref(item, releaseId);
    if (href) router.push(href);
    else if (item.kind === 'person') setAsking(item);
  };

  const sheets = (
    <>
      {asking ? (
        <WorkRequestSheet
          person={{ userId: asking.userId, displayName: asking.name }}
          defaultRole={asking.primaryRole}
          releaseId={releaseId || null}
          onClose={() => setAsking(null)}
          onSent={() => {
            setSentTo(asking.key);
            setAsking(null);
          }}
        />
      ) : null}
      {inviting ? (
        <InviteSheet
          remaining={inviting.remaining}
          defaultRole={inviting.role}
          onClose={() => setInviting(null)}
          onCreated={() => undefined}
        />
      ) : null}
    </>
  );

  if (!loaded && !error) return <CrewSkeleton />;

  if (open) {
    const choice = crewRolloutChoice(rolloutOptions.length);
    const personAbout = open.kind === 'person' ? about[open.userId] : undefined;
    const sent = sentTo === open.key;
    return (
      <div className="mx-auto w-full max-w-xl pb-12 pt-5 sm:pt-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setOpenKey(null)}
            aria-label="Back to Crew"
            className="motion-focus motion-press grid h-10 w-10 shrink-0 place-items-center rounded-full border border-stroke-default bg-bg-surface text-content-secondary hover:text-content-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <p className="text-small text-content-secondary">Crew</p>
        </div>

        <div className="mt-5 flex items-center gap-4">
          {open.kind === 'distribution' ? (
            <span className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-content-primary text-section font-bold text-content-inverse">
              {profileInitials(open.name)}
            </span>
          ) : (
            <ProfileFace name={open.name} photoUrl={open.photoUrl} size={80} />
          )}
          <div className="min-w-0">
            <h1 className="font-display truncate text-section font-semibold leading-tight text-content-primary">{open.name}</h1>
            <p className="text-body text-content-secondary">{crewHeadLine(open)}</p>
          </div>
        </div>

        {open.kind === 'curator' && open.playlists.length > 0 ? (
          <ul className={`${CARD} mt-5 divide-y divide-stroke-subtle px-4`}>
            {open.playlists.map((playlist) => {
              const followers = playlistFollowers(playlist.followerCount);
              const listen = playlistListenLink(playlist);
              const row = (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-semibold text-content-primary">{playlist.name}</p>
                    {playlist.genres.length > 0 ? (
                      <p className="truncate text-small text-content-secondary">{playlist.genres.join(', ')}</p>
                    ) : null}
                  </div>
                  {followers ? <p className="shrink-0 text-small tabular-nums text-content-secondary">{followers}</p> : null}
                </>
              );
              // One tap opens the playlist where it lives, so you can listen before you pitch (#1812).
              return (
                <li key={playlist.id} className="[&:first-child>a]:rounded-t-xl [&:last-child>a]:rounded-b-xl">
                  {listen ? (
                    <a
                      href={listen.href}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="motion-focus -mx-4 flex min-h-11 items-center gap-3 px-4 py-3 transition-colors hover:bg-bg-hover"
                    >
                      {row}
                      <span className="sr-only">{listen.hint}</span>
                      <ExternalLink className="h-4 w-4 shrink-0 text-content-secondary" aria-hidden="true" />
                    </a>
                  ) : (
                    <div className="flex items-center gap-3 py-3">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}

        {open.kind === 'person' && personAbout && personAbout !== 'none' ? (
          <section className={`${CARD} mt-5 flex flex-col gap-3 p-4`}>
            <h2 className="text-body font-semibold text-content-primary">About</h2>
            {personAbout === 'loading' ? (
              <div aria-hidden="true" className="flex animate-pulse flex-col gap-2">
                <div className="h-3.5 w-full rounded-full bg-bg-elevated" />
                <div className="h-3.5 w-2/3 rounded-full bg-bg-elevated" />
              </div>
            ) : (
              <>
                {personAbout.bio ? <p className="whitespace-pre-line text-body leading-relaxed text-content-secondary">{personAbout.bio}</p> : null}
                {personAbout.links.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {personAbout.links.map((link) => (
                      <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer" className={OUTLINE}>
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        {link.label}
                      </a>
                    ))}
                  </div>
                ) : null}
              </>
            )}
          </section>
        ) : null}

        {open.kind === 'person' && open.delivered > 0 ? (
          <p className="mt-3 text-small text-content-secondary">
            Delivered on {open.delivered === 1 ? '1 drop' : `${open.delivered} drops`} in Urganize.
          </p>
        ) : null}

        {open.kind === 'distribution' ? (
          <p className={`${CARD} mt-5 p-4 text-body leading-relaxed text-content-secondary`}>{DISTRIBUTION_LINE}</p>
        ) : null}

        {sent ? (
          <div role="status" className={`${CARD} mt-5 flex items-center gap-3 px-4 py-3`}>
            <Check className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
            <div>
              <p className="text-body font-semibold text-content-primary">Request sent</p>
              <p className="text-small text-content-secondary">
                {open.name.split(' ')[0]} replies here.{release ? ` It shows on ${release.title} too.` : ''}
              </p>
            </div>
          </div>
        ) : choice === 'none' ? (
          <p className="mt-5 text-body text-content-secondary">Start a drop first, then ask for it here.</p>
        ) : (
          <div className="mt-5 flex flex-col gap-2">
            {choice === 'pick' ? (
              <label className="flex flex-col gap-2">
                <span className="text-body font-medium text-content-primary">For which drop?</span>
                <select value={releaseId} onChange={(event) => setChosenReleaseId(event.target.value)} className={FIELD}>
                  {rolloutOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.artistName ? `${option.title} · ${option.artistName}` : option.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="text-small text-content-secondary">For {release?.title}</p>
            )}
            <button type="button" onClick={() => act(open)} className={`${PRIMARY} w-full sm:w-auto sm:self-start`}>
              {crewActionLabel(open)}
            </button>
          </div>
        )}
        {sheets}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl pb-12 pt-5 sm:pt-6">
      <h1 className="font-display text-title-phone font-semibold leading-tight text-content-primary">Crew</h1>
      <p className="mt-1 text-body leading-relaxed text-content-secondary">The people who make drops happen.</p>

      {error ? (
        <p role="alert" className="mt-6 text-sm text-status-error">
          {error}
        </p>
      ) : (
        <>
          {chips.length > 2 ? (
            <div className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Role">
              {chips.map((key) => {
                const on = activeCategory === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setCategory(key)}
                    className={`hit-44 relative motion-focus shrink-0 rounded-full border px-3.5 py-2 text-small font-bold ${
                      on
                        ? 'border-transparent bg-content-primary text-content-inverse'
                        : 'border-stroke-default text-content-secondary hover:text-content-primary'
                    }`}
                  >
                    {crewCategoryLabel(key)}
                  </button>
                );
              })}
            </div>
          ) : null}

          {need && needLines && activeCategory === 'all' ? (
            needMatches.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setChosenReleaseId(need.releaseId);
                  setCategory(need.category);
                }}
                className={`${CARD} motion-focus motion-press mt-5 flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-bg-hover sm:max-w-xl`}
              >
                <span className="flex shrink-0 -space-x-2">
                  {needMatches.slice(0, 2).map((item) => (
                    <span key={item.key} className="rounded-full ring-2 ring-bg-base">
                      <ProfileFace name={item.name} photoUrl={item.photoUrl} size={36} />
                    </span>
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-semibold leading-snug text-content-primary">{needLines.title}</span>
                  <span className="block text-small text-content-secondary">{needLines.detail}</span>
                </span>
              </button>
            ) : (
              <div className={`${CARD} mt-5 flex flex-col gap-3 px-4 py-3 sm:max-w-xl`}>
                <div>
                  <p className="text-body font-semibold leading-snug text-content-primary">{needLines.title}</p>
                  <p className="text-small text-content-secondary">{needLines.detail}</p>
                </div>
                {DIRECTORY_ENABLED ? (
                  <button type="button" onClick={() => void openInvite(need.role)} className={`${OUTLINE} self-start`}>
                    Invite one you trust
                  </button>
                ) : null}
              </div>
            )
          ) : null}

          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {shown.map((item) => (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => openItem(item)}
                  className={`${CARD} motion-focus motion-press flex w-full flex-col overflow-hidden text-left hover:bg-bg-hover`}
                >
                  <span className="relative block aspect-square w-full overflow-hidden bg-bg-elevated">
                    <CardFace item={item} />
                  </span>
                  <span className="flex flex-col gap-1 p-3">
                    <span className="block truncate text-body font-semibold text-content-primary">{item.name}</span>
                    <span className="block truncate text-small text-content-secondary">{item.role}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {DIRECTORY_ENABLED ? (
            <div className="mt-6 flex flex-col gap-1 text-center text-small text-content-secondary">
              <p>
                Do this work?{' '}
                <button
                  type="button"
                  onClick={() => openSettings({ segment: 'directory', section: DIRECTORY_SETTINGS_ANCHOR })}
                  className={TEXT_LINK}
                >
                  Add yourself
                </button>
              </p>
              <p>
                Know someone good?{' '}
                <button type="button" onClick={() => void openInvite()} className={TEXT_LINK}>
                  Invite them
                </button>
              </p>
            </div>
          ) : null}
        </>
      )}
      {sheets}
    </div>
  );
}
