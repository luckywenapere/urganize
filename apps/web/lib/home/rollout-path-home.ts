/**
 * What Home's three-tab page hands the path (#1614 step 4). Pure.
 *
 *  - Which drops the viewer owns: work given to nobody on those counts as
 *    theirs (Oyin's decision 1, isMyTask).
 *  - Each drop as the path reads it. The team is the workspace, so its size
 *    and its waiting invites are the same for every drop; a link copied from
 *    the invite sheet counts for the drop it was copied on.
 *  - Which skeleton to draw while work loads, so Home does not jump.
 */

import type { PathRelease } from './rollout-path';

type HomeDrop = { id: string; title: string; releaseDate: string | null; ownerUserId: string };

export function ownedReleaseIds(releases: readonly HomeDrop[], viewerId: string): Set<string> {
  if (!viewerId) return new Set();
  return new Set(releases.filter((entry) => entry.ownerUserId === viewerId).map((entry) => entry.id));
}

export function homePathReleases(
  releases: readonly HomeDrop[],
  viewerId: string,
  team: { memberCount: number; invitedCount: number; sharedReleaseIds: ReadonlySet<string> }
): PathRelease[] {
  const teamSize = Math.max(1, team.memberCount);
  return releases.map((entry) => ({
    id: entry.id,
    title: entry.title,
    releaseDate: entry.releaseDate,
    ownedByViewer: Boolean(viewerId) && entry.ownerUserId === viewerId,
    teamSize,
    inviteSent: team.invitedCount > 0 || team.sharedReleaseIds.has(entry.id),
  }));
}

/** True when the path's skeleton should hold the slot: the switch is on and a drop is coming or undated. */
export function showsPathSkeleton(enabled: boolean, releases: readonly HomeDrop[], today: string): boolean {
  if (!enabled) return false;
  return releases.some((entry) => {
    const day = (entry.releaseDate ?? '').slice(0, 10);
    return !/^\d{4}-\d{2}-\d{2}$/.test(day) || day >= today;
  });
}

/**
 * The drop "1 more drop" moves to: the next one in the path's order (nearest
 * release day first, then undated), back to the first after the last, so
 * every drop can be reached. Null when there is no other drop.
 */
export function nextDropId(order: readonly string[], currentId: string): string | null {
  const others = order.filter((id) => id !== currentId);
  if (others.length === 0) return null;
  const at = order.indexOf(currentId);
  if (at === -1) return order[0];
  return order[(at + 1) % order.length];
}
