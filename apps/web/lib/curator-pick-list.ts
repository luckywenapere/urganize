/**
 * The list a team picks curators from (#1736, founder approved mock
 * docs/mocks/curator-pick-list): each curator once, their playlists under them,
 * instead of the same person on every row.
 *
 * There is no "tick all" on a curator, on purpose: a drop can have 10 pitches
 * waiting, and one curator can own 10 playlists.
 */
import { normalizeCreditPrice } from './pitch-credits';
import { curatorGroupKey, playlistCountLabel } from './pitch-groups';
import { creditsAmount } from './pitch-summary';

export type PickablePlaylist = {
  id: string;
  name: string;
  curatorName: string;
  curatorPhotoUrl?: string | null;
  curatorKey?: string;
  creditPrice?: number;
};

export type CuratorChoice<P> = {
  key: string;
  curatorName: string;
  curatorPhotoUrl: string | null;
  playlists: P[];
  /** What every playlist costs, or null when they differ and each shows its own. */
  samePrice: number | null;
};

export function groupPlaylistsByCurator<P extends PickablePlaylist>(playlists: readonly P[]): CuratorChoice<P>[] {
  const groups = new Map<string, CuratorChoice<P>>();
  for (const playlist of playlists) {
    const key = curatorGroupKey(playlist);
    const price = normalizeCreditPrice(playlist.creditPrice);
    const group = groups.get(key);
    if (!group) {
      groups.set(key, {
        key,
        curatorName: playlist.curatorName.trim(),
        curatorPhotoUrl: playlist.curatorPhotoUrl ?? null,
        playlists: [playlist],
        samePrice: price,
      });
      continue;
    }
    group.playlists.push(playlist);
    if (group.samePrice !== price) group.samePrice = null;
  }
  return [...groups.values()];
}

/** The line under a curator's name. */
export function curatorLine(group: CuratorChoice<PickablePlaylist>, picked: number): string {
  const { playlists, samePrice } = group;
  const price = samePrice === null ? '' : ` · ${creditsAmount(samePrice)}`;
  if (playlists.length === 1) return `${playlists[0].name}${price}`;
  if (picked > 0) return `${picked} of ${playlists.length} picked`;
  return `${playlistCountLabel(playlists.length)}${price}`;
}

/** Closed until tapped, except when this curator is the only one listed. */
export const isCuratorOpen = (choice: boolean | undefined, curators: number): boolean => choice ?? curators === 1;
