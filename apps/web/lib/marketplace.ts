/**
 * The Marketplace (#1546, founder approved docs/mocks/marketplace v2).
 *
 * One page where a team finds someone for the next job on a rollout and books
 * them. It is a shop window over three things Urganize already has, not a new
 * store with its own sellers:
 *  - the distribution partner (lib/distribution.ts) -> that rollout's
 *    Distribute page,
 *  - playlist curators (the Pitching browse) -> that rollout's Pitch tab,
 *    narrowed to the curator when they have a public page,
 *  - people in the Directory who take work -> a work request, which then shows
 *    on the rollout as a sent request.
 * So booking never invents a second flow: every row hands off to a page the
 * team already uses.
 *
 * Pure: no React, no I/O, no environment reads. The page fetches and calls in.
 */

import { DISTRIBUTION_PARTNER } from './distribution';
import { DIRECTORY_ROLE_LABELS, type DirectoryRole } from './directory-roles';
import { findRoleGaps, type GapTask } from './role-gaps';
import { rolloutPitchPath } from './pitching';
import type { DirectoryEntry } from './directory-search';
import { canShowMessageButton, type ProfileType } from './directory-profile-type';
import type { BrowsablePlaylist } from '@/types/pitching';

export type MarketplaceCategoryKey =
  | 'all'
  | 'distribution'
  | 'mastering'
  | 'mixing'
  | 'artwork'
  | 'playlists'
  | 'pr'
  | 'video';

/** The chip row, in the order a rollout tends to need them. A role listed here
 *  is what puts a Directory person under that chip; a role in no category
 *  (manager, A&R, booking agent...) keeps them off the Marketplace, since it
 *  is not a service you book for a rollout. */
export const MARKETPLACE_CATEGORIES: ReadonlyArray<{
  key: MarketplaceCategoryKey;
  label: string;
  roles: readonly DirectoryRole[];
}> = [
  { key: 'all', label: 'All', roles: [] },
  { key: 'distribution', label: 'Distribution', roles: ['distributor'] },
  { key: 'mastering', label: 'Mastering', roles: ['master_engineer'] },
  { key: 'mixing', label: 'Mixing', roles: ['mix_engineer'] },
  { key: 'artwork', label: 'Artwork', roles: ['graphic_designer', 'photographer'] },
  { key: 'playlists', label: 'Playlists', roles: ['playlist_curator'] },
  { key: 'pr', label: 'PR', roles: ['pr', 'digital_marketer'] },
  { key: 'video', label: 'Video', roles: ['videographer', 'video_director'] },
];

export function marketplaceCategoryForRole(role: DirectoryRole): MarketplaceCategoryKey | null {
  return MARKETPLACE_CATEGORIES.find((category) => category.roles.includes(role))?.key ?? null;
}

export function marketplaceCategoryLabel(key: MarketplaceCategoryKey): string {
  return MARKETPLACE_CATEGORIES.find((category) => category.key === key)?.label ?? 'All';
}

type ItemBase = {
  key: string;
  name: string;
  /** One line: what they do. */
  what: string;
  /** The quiet right-hand line on the row. */
  aside: string;
  photoUrl: string | null;
  categories: MarketplaceCategoryKey[];
};

export type MarketplaceItem =
  | (ItemBase & { kind: 'distribution' })
  | (ItemBase & { kind: 'curator'; curatorSlug: string | null; playlistCount: number })
  | (ItemBase & { kind: 'person'; userId: string; city: string | null; primaryRole: DirectoryRole; roles: DirectoryRole[] });

const followerLine = (count: number): string => `${count.toLocaleString('en')} followers`;

function personItem(entry: DirectoryEntry, viewerType: ProfileType | null): MarketplaceItem | null {
  // Only people open to work: the Directory shows the ask button to nobody
  // else (canShowMessageButton), so a row anyone else could open would be a
  // service page with no way to book.
  if (entry.availability !== 'open') return null;
  // The Directory's own rule for who may ask whom, applied once the viewer is
  // known, so a row never offers an ask the server would refuse.
  if (viewerType && !canShowMessageButton({ targetType: entry.profileType ?? null, availability: entry.availability, viewerType })) {
    return null;
  }
  const bookable = entry.roles.filter((r) => marketplaceCategoryForRole(r.role) !== null);
  if (bookable.length === 0) return null;
  // Lead with the role they have delivered most, so the line says what they are proven at.
  const ordered = [...bookable].sort((a, b) => b.delivered - a.delivered);
  const delivered = ordered.reduce((sum, r) => sum + Math.max(0, r.delivered), 0);
  const categories = Array.from(new Set(ordered.map((r) => marketplaceCategoryForRole(r.role) as MarketplaceCategoryKey)));
  return {
    kind: 'person',
    key: `person:${entry.userId}`,
    userId: entry.userId,
    name: entry.displayName,
    what: ordered.map((r) => DIRECTORY_ROLE_LABELS[r.role]).join(', '),
    aside: delivered > 0 ? `${delivered} delivered` : 'Open to work',
    photoUrl: entry.avatarUrl ?? null,
    city: entry.city,
    primaryRole: ordered[0].role,
    roles: ordered.map((r) => r.role),
    categories,
  };
}

function curatorItems(playlists: readonly BrowsablePlaylist[]): MarketplaceItem[] {
  // The browse carries no curator id, so the name is the key, as in
  // lib/curator-groups.ts. Every playlist of one curator carries the same name.
  const groups = new Map<string, BrowsablePlaylist[]>();
  for (const playlist of playlists) {
    const key = (playlist.curatorName || 'Curator').trim().toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), playlist]);
  }
  return [...groups.entries()].map(([key, list]) => {
    const followers = list.reduce((sum, p) => sum + Math.max(0, p.followerCount ?? 0), 0);
    const first = list[0];
    return {
      kind: 'curator' as const,
      key: `curator:${key}`,
      name: (first.curatorName || 'Curator').trim(),
      what: list.length === 1 ? first.name : `${list.length} playlists`,
      aside: followers > 0 ? followerLine(followers) : 'Playlist curator',
      photoUrl: list.find((p) => p.curatorPhotoUrl)?.curatorPhotoUrl ?? null,
      curatorSlug: list.find((p) => p.curatorSlug)?.curatorSlug ?? null,
      playlistCount: list.length,
      categories: ['playlists'],
    };
  });
}

/** Every row, partner first, then curators, then people. */
export function buildMarketplaceItems({
  people,
  playlists,
  viewerType = null,
}: {
  people: readonly DirectoryEntry[];
  playlists: readonly BrowsablePlaylist[];
  /** The Directory's answer for who is looking (GET /api/directory). */
  viewerType?: ProfileType | null;
}): MarketplaceItem[] {
  const partner: MarketplaceItem = {
    kind: 'distribution',
    key: 'distribution:partner',
    name: DISTRIBUTION_PARTNER.name,
    what: 'Distribution to the major stores',
    aside: 'Our partner',
    photoUrl: null,
    categories: ['distribution'],
  };
  const persons = people.map((entry) => personItem(entry, viewerType)).filter((item): item is MarketplaceItem => item !== null);
  return [partner, ...curatorItems(playlists), ...persons];
}

export function filterMarketplaceItems(
  items: readonly MarketplaceItem[],
  category: MarketplaceCategoryKey,
  query: string
): MarketplaceItem[] {
  const words = query.trim().toLowerCase();
  return items.filter((item) => {
    if (category !== 'all' && !item.categories.includes(category)) return false;
    if (!words) return true;
    return `${item.name} ${item.what}`.toLowerCase().includes(words);
  });
}

export type MarketplaceNeed = {
  releaseId: string;
  releaseTitle: string;
  role: DirectoryRole;
  category: MarketplaceCategoryKey;
  dueDate: string | null;
};

type NeedRelease = { id: string; title: string; ownerUserId: string; status: string };
type NeedTask = GapTask & { releaseId: string | null };

/**
 * The one line only Urganize can show: the soonest job one of your own live
 * rollouts still needs someone for. It reuses the role gaps rule
 * (lib/role-gaps.ts), so the Marketplace and the rollout's own panel can never
 * disagree about what is missing. Null when there is nothing to say.
 */
export function pickMarketplaceNeed(
  releases: readonly NeedRelease[],
  tasks: readonly NeedTask[],
  userId: string | null | undefined
): MarketplaceNeed | null {
  if (!userId) return null;
  let best: MarketplaceNeed | null = null;
  for (const release of releases) {
    if (release.ownerUserId !== userId) continue;
    if (release.status === 'released' || release.status === 'archived') continue;
    const gaps = findRoleGaps(
      tasks.filter((task) => task.releaseId === release.id),
      release.ownerUserId
    );
    for (const gap of gaps) {
      const category = marketplaceCategoryForRole(gap.role);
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

/** Where Book goes for a rollout. Null for a person, who is asked through a
 *  work request rather than sent to a page. */
export function marketplaceBookHref(item: MarketplaceItem, releaseId: string): string | null {
  if (item.kind === 'distribution') return `/dashboard/distribute/${encodeURIComponent(releaseId)}`;
  if (item.kind === 'curator') return rolloutPitchPath(releaseId, { curator: item.curatorSlug ?? undefined });
  return null;
}

/** The main button's words on a service. */
export function marketplaceBookLabel(item: MarketplaceItem): string {
  if (item.kind === 'distribution') return 'Go to distribution';
  if (item.kind === 'curator') return 'Pitch this curator';
  return 'Ask to book';
}

/** The one sentence on a service page. */
export function marketplaceServiceLine(item: MarketplaceItem): string {
  if (item.kind === 'distribution') {
    return 'Your songs in the major stores. Send a rollout from its Distribute page.';
  }
  if (item.kind === 'curator') {
    const playlists = item.playlistCount === 1 ? 'One playlist' : `${item.playlistCount} playlists`;
    const reach = item.aside.endsWith('followers') ? `, ${item.aside}` : '';
    return `${playlists}${reach}. Pitch a song and they answer in Urganize.`;
  }
  const where = item.city ? ` in ${item.city}` : '';
  return `${item.what}${where}. Ask them and they reply in Urganize.`;
}

const ROLE_WITH_ARTICLE = (role: DirectoryRole): string => {
  const label = DIRECTORY_ROLE_LABELS[role].toLowerCase();
  if (role === 'pr') return 'PR';
  return /^[aeiou]/.test(label) ? `an ${label}` : `a ${label}`;
};

/** The two lines of the needs row: what is missing, then when and how many
 *  can do it. The count is a sentence, never a stat block. */
export function marketplaceNeedLines(need: MarketplaceNeed, available: number): { title: string; detail: string } {
  const title = `${need.releaseTitle} needs ${ROLE_WITH_ARTICLE(need.role)}`;
  const due = need.dueDate ? formatDueDay(need.dueDate) : null;
  const here = available === 0 ? 'Nobody here yet.' : available === 1 ? '1 here.' : `${available} here.`;
  return { title, detail: due ? `Due ${due}. ${here}` : here };
}

function formatDueDay(value: string): string | null {
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(parsed);
}
