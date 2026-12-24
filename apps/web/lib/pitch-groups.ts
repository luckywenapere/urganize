/**
 * Sent pitches grouped by curator (#1552, founder approved mock): the
 * curator's name once, their playlists under it, instead of the same name on
 * every row. Groups keep the order their first pitch came in, and pitches keep
 * theirs inside a group. A pitch has no curator id, so the name is the key,
 * compared without case or outer spaces.
 */
export type CuratorGroup<P> = {
  key: string;
  curatorName: string;
  curatorPhotoUrl: string | null;
  pitches: P[];
};

/**
 * Who a row belongs to. The browse list numbers its curators (`curatorKey`), so
 * two people with one name stay apart; a sent pitch has only the name.
 */
export const curatorGroupKey = (row: { curatorName: string; curatorKey?: string }): string =>
  row.curatorKey ? `#${row.curatorKey}` : row.curatorName.trim().toLowerCase();

export function groupPitchesByCurator<P extends { curatorName: string; curatorPhotoUrl?: string | null }>(
  pitches: readonly P[]
): CuratorGroup<P>[] {
  const groups = new Map<string, CuratorGroup<P>>();
  for (const pitch of pitches) {
    const name = pitch.curatorName.trim();
    const key = curatorGroupKey(pitch);
    const group = groups.get(key);
    if (group) {
      group.pitches.push(pitch);
      if (!group.curatorPhotoUrl && pitch.curatorPhotoUrl) group.curatorPhotoUrl = pitch.curatorPhotoUrl;
    } else {
      groups.set(key, { key, curatorName: name, curatorPhotoUrl: pitch.curatorPhotoUrl ?? null, pitches: [pitch] });
    }
  }
  return [...groups.values()];
}

/** "3 playlists" / "1 playlist", under the curator's name. */
export function playlistCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'playlist' : 'playlists'}`;
}
