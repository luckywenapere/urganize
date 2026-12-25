/**
 * Crew (#1546, founder approved docs/mocks/marketplace v4, 18 Dec 2026).
 *
 * The people who make rollouts happen, on one page: who can do the next job on
 * a rollout, their proof, and one ask. It is a window over three things
 * Urganize already has, not a new store with its own sellers:
 *  - the distribution partner (lib/distribution.ts) -> that rollout's
 *    Distribute page,
 *  - playlist curators (the Pitching browse) -> that rollout's Pitch tab,
 *    narrowed to the curator when they have a public page,
 *  - people in the Directory who take work -> a work request, which then shows
 *    on the rollout as a sent request.
 * So asking never invents a second flow: every card hands off to a page the
 * team already uses.
 *
 * It was called the Marketplace until v3 (founder: these are people in the
 * music industry, not products). v4 cut it to what we really have (checked in
 * production 18 Dec 2026: 0 outside people listed, 5 curators with 19
 * playlists, 0 delivered-work records), so there is no search, no "Open to
 * work" badge, and a role chip only where someone is.
 *
 * Pure: no React, no I/O, no environment reads. The page fetches and calls in.
 */

import { DISTRIBUTION_PARTNER } from './distribution';
import { DIRECTORY_ROLE_LABELS, type DirectoryRole } from './directory-roles';
import { findRoleGaps, type GapTask } from './role-gaps';
import { rolloutPitchPath } from './pitching';
import type { DirectoryEntry } from './directory-search';
import { canShowMessageButton, type ProfileType } from './directory-profile-type';
import { PITCH_PLATFORM_LABELS } from '@/lib/pitching';
import type { BrowsablePlaylist, PitchPlatform } from '@/types/pitching';

export type CrewCategoryKey = 'all' | 'playlists' | 'mix_master' | 'cover_art' | 'pr' | 'video' | 'distribution';

/** The chip row, in the order a rollout tends to need them, in the words music
 *  people use. A role listed here is what puts a Directory person under that
 *  chip; a role in no category (manager, A&R, booking agent...) keeps them off
 *  Crew, since it is not a job you ask for on a rollout. */
export const CREW_CATEGORIES: ReadonlyArray<{
  key: CrewCategoryKey;
  label: string;
  roles: readonly DirectoryRole[];
}> = [
  { key: 'all', label: 'All', roles: [] },
  { key: 'playlists', label: 'Playlists', roles: ['playlist_curator'] },
  { key: 'mix_master', label: 'Mix and master', roles: ['master_engineer', 'mix_engineer'] },
  { key: 'cover_art', label: 'Cover art', roles: ['graphic_designer', 'photographer'] },
  { key: 'pr', label: 'PR', roles: ['pr', 'digital_marketer'] },
  { key: 'video', label: 'Video', roles: ['videographer', 'video_director'] },
  { key: 'distribution', label: 'Distribution', roles: ['distributor'] },
];

export function crewCategoryForRole(role: DirectoryRole): CrewCategoryKey | null {
  return CREW_CATEGORIES.find((category) => category.roles.includes(role))?.key ?? null;
}

export function crewCategoryLabel(key: CrewCategoryKey): string {
  return CREW_CATEGORIES.find((category) => category.key === key)?.label ?? 'All';
}

export type CrewPlaylist = {
  id: string;
  name: string;
  genres: string[];
  followerCount: number | null;
  platform: PitchPlatform;
  url: string;
};

type ItemBase = {
  key: string;
  name: string;
  /** One line under the name on a card: what they do. */
  role: string;
  photoUrl: string | null;
  categories: CrewCategoryKey[];
};

export type CrewItem =
  | (ItemBase & { kind: 'distribution' })
  | (ItemBase & { kind: 'curator'; curatorSlug: string | null; playlists: CrewPlaylist[] })
  | (ItemBase & {
      kind: 'person';
      userId: string;
      city: string | null;
      primaryRole: DirectoryRole;
      roles: DirectoryRole[];
      /** Records of delivered work. Shown only when above 0 (v4: never a claim we can't back). */
      delivered: number;
    });

function personItem(entry: DirectoryEntry, viewerType: ProfileType | null): CrewItem | null {
  // Only people open to work: the Directory shows the ask button to nobody
  // else (canShowMessageButton), so a card anyone else could open would be a
  // page with no way to ask. It is also why no card needs an "Open to work"
  // badge: every person here is.
  if (entry.availability !== 'open') return null;
  // The Directory's own rule for who may ask whom, applied once the viewer is
  // known, so a card never offers an ask the server would refuse.
  if (viewerType && !canShowMessageButton({ targetType: entry.profileType ?? null, availability: entry.availability, viewerType })) {
    return null;
  }
  const askable = entry.roles.filter((r) => crewCategoryForRole(r.role) !== null);
  if (askable.length === 0) return null;
  // Lead with the role they have delivered most, so the line says what they are proven at.
  const ordered = [...askable].sort((a, b) => b.delivered - a.delivered);
  const delivered = ordered.reduce((sum, r) => sum + Math.max(0, r.delivered), 0);
  const categories = Array.from(new Set(ordered.map((r) => crewCategoryForRole(r.role) as CrewCategoryKey)));
  return {
    kind: 'person',
    key: `person:${entry.userId}`,
    userId: entry.userId,
    name: entry.displayName,
    role: ordered.map((r) => DIRECTORY_ROLE_LABELS[r.role]).join(', '),
    photoUrl: entry.avatarUrl ?? null,
    city: entry.city,
    primaryRole: ordered[0].role,
    roles: ordered.map((r) => r.role),
    delivered,
    categories,
  };
}

function curatorItems(playlists: readonly BrowsablePlaylist[]): CrewItem[] {
  // The browse carries no curator id, so the name is the key, as in
  // lib/curator-groups.ts. Every playlist of one curator carries the same name.
  const groups = new Map<string, BrowsablePlaylist[]>();
  for (const playlist of playlists) {
    const key = (playlist.curatorName || 'Curator').trim().toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), playlist]);
  }
  return [...groups.entries()].map(([key, list]) => ({
    kind: 'curator' as const,
    key: `curator:${key}`,
    name: (list[0].curatorName || 'Curator').trim(),
    role: 'Playlist curator',
    photoUrl: list.find((p) => p.curatorPhotoUrl)?.curatorPhotoUrl ?? null,
    curatorSlug: list.find((p) => p.curatorSlug)?.curatorSlug ?? null,
    // Most followers first: the playlist that carries their name leads.
    playlists: [...list]
      .sort((a, b) => (b.followerCount ?? 0) - (a.followerCount ?? 0))
      .map((p) => ({ id: p.id, name: p.name, genres: p.genres ?? [], followerCount: p.followerCount, platform: p.platform, url: p.url })),
    categories: ['playlists'],
  }));
}

/** Every card: curators first (most of what we have), then people, then the partner. */
export function buildCrewItems({
  people,
  playlists,
  viewerType = null,
}: {
  people: readonly DirectoryEntry[];
  playlists: readonly BrowsablePlaylist[];
  /** The Directory's answer for who is looking (GET /api/directory). */
  viewerType?: ProfileType | null;
}): CrewItem[] {
  const partner: CrewItem = {
    kind: 'distribution',
    key: 'distribution:partner',
    name: DISTRIBUTION_PARTNER.name,
    role: 'Distribution',
    photoUrl: null,
    categories: ['distribution'],
  };
  const persons = people.map((entry) => personItem(entry, viewerType)).filter((item): item is CrewItem => item !== null);
  return [...curatorItems(playlists), ...persons, partner];
}

export function filterCrewItems(items: readonly CrewItem[], category: CrewCategoryKey): CrewItem[] {
  if (category === 'all') return [...items];
  return items.filter((item) => item.categories.includes(category));
}

/** The chips worth showing: All, then only the roles somebody is in. A chip
 *  that opens an empty list is a promise the page can't keep. */
export function crewChips(items: readonly CrewItem[]): CrewCategoryKey[] {
  const present = new Set(items.flatMap((item) => item.categories));
  return CREW_CATEGORIES.filter((category) => category.key === 'all' || present.has(category.key)).map((c) => c.key);
}

export type CrewNeed = {
  releaseId: string;
  releaseTitle: string;
  role: DirectoryRole;
  category: CrewCategoryKey;
  dueDate: string | null;
};

type NeedRelease = { id: string; title: string; ownerUserId: string; status: string };
type NeedTask = GapTask & { releaseId: string | null };

/**
 * The one line only Urganize can show: the soonest job one of your own live
 * rollouts still needs someone for. It reuses the role gaps rule
 * (lib/role-gaps.ts), so Crew and the rollout's own panel can never disagree
 * about what is missing. Null when there is nothing to say.
 */
export function pickCrewNeed(
  releases: readonly NeedRelease[],
  tasks: readonly NeedTask[],
  userId: string | null | undefined
): CrewNeed | null {
  if (!userId) return null;
  let best: CrewNeed | null = null;
  for (const release of releases) {
    if (release.ownerUserId !== userId) continue;
    if (release.status === 'released' || release.status === 'archived') continue;
    const gaps = findRoleGaps(
      tasks.filter((task) => task.releaseId === release.id),
      release.ownerUserId
    );
    for (const gap of gaps) {
      const category = crewCategoryForRole(gap.role);
      if (!category) continue;
      const candidate = { releaseId: release.id, releaseTitle: release.title, role: gap.role, category, dueDate: gap.dueDate };
      if (!best || isSooner(candidate.dueDate, best.dueDate)) best = candidate;
      break; // gaps arrive soonest first
    }
  }
  return best;
}

function isSooner(a: string | null, b: string | null): boolean {
  if (!a) return false;
  if (!b) return true;
  return a < b;
}

/** Where the main button goes for a rollout. Null for a person, who is asked
 *  through a work request rather than sent to a page. */
export function crewActionHref(item: CrewItem, releaseId: string): string | null {
  if (item.kind === 'distribution') return `/distro/${encodeURIComponent(releaseId)}`;
  if (item.kind === 'curator') return rolloutPitchPath(releaseId, { curator: item.curatorSlug ?? undefined });
  return null;
}

const firstName = (name: string): string => name.trim().split(/\s+/)[0] || name.trim();

/** The main button's words: a person is asked by name, a curator is pitched by name. */
export function crewActionLabel(item: CrewItem): string {
  if (item.kind === 'distribution') return 'Go to distribution';
  if (item.kind === 'curator') return `Pitch to ${firstName(item.name)}`;
  return `Ask ${firstName(item.name)}`;
}

/** The line under the name on a person's or curator's page. */
export function crewHeadLine(item: CrewItem): string {
  if (item.kind === 'distribution') return 'Our distribution partner';
  if (item.kind === 'curator') {
    const count = item.playlists.length;
    return `Playlist curator · ${count === 1 ? '1 playlist' : `${count} playlists`}`;
  }
  return item.city ? `${item.role} · ${item.city}` : item.role;
}

/** The partner page's one sentence. */
export const DISTRIBUTION_LINE = 'Your songs in the major stores. Send a drop from its Distribute page.';

/** A playlist's quiet right-hand line. Null when the count is unknown, so the
 *  page says nothing rather than "0 followers". */
export function playlistFollowers(count: number | null): string | null {
  if (count === null || count <= 0) return null;
  return `${count.toLocaleString('en')} followers`;
}

/** Where a playlist opens so you can listen before you pitch (#1812). Null when
 *  the saved link is not a web address, so the row stays plain text. */
export function playlistListenLink(playlist: Pick<CrewPlaylist, 'platform' | 'url'>): { href: string; hint: string } | null {
  const href = playlist.url.trim();
  if (!/^https?:\/\//i.test(href)) return null;
  const where = playlist.platform === 'other' ? '' : ` on ${PITCH_PLATFORM_LABELS[playlist.platform]}`;
  return { href, hint: `Listen${where}, opens in a new tab` };
}

const ROLE_WITH_ARTICLE = (role: DirectoryRole): string => {
  if (role === 'pr') return 'PR';
  const label = DIRECTORY_ROLE_LABELS[role].toLowerCase();
  return /^[aeiou]/.test(label) ? `an ${label}` : `a ${label}`;
};

/** The two lines of the needs card: what is missing, then when and who can
 *  help. The count is a sentence, never a stat block. With nobody, it says so,
 *  and the page offers an invite instead of an empty list. */
export function crewNeedLines(need: CrewNeed, available: number): { title: string; detail: string } {
  const title = need.role === 'playlist_curator'
    ? `${need.releaseTitle} needs playlist pitches`
    : `${need.releaseTitle} needs ${ROLE_WITH_ARTICLE(need.role)}`;
  const who = need.role === 'playlist_curator' ? 'curator' : 'person';
  const help =
    available === 0
      ? 'Nobody here does this yet.'
      : available === 1
        ? `1 ${who} can help.`
        : `${available} ${who === 'person' ? 'people' : 'curators'} can help.`;
  const due = need.dueDate ? formatDueDay(need.dueDate) : null;
  return { title, detail: due ? `Due ${due}. ${help}` : help };
}

function formatDueDay(value: string): string | null {
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(parsed);
}

/** How the rollout is chosen on a page: a picker only when there is a real
 *  choice, one quiet line when there is one rollout, and a note when there is
 *  none yet. */
export function crewRolloutChoice(count: number): 'none' | 'one' | 'pick' {
  if (count <= 0) return 'none';
  return count === 1 ? 'one' : 'pick';
}
