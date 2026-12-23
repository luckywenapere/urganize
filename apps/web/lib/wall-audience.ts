// Who is looking at the plan wall.
//
// No team is NOT the same as "a teammate who cannot pay". The server sends no
// team for a free-pass account, and the client gets none when the request fails.
// Reading both as a teammate told the founder, and any owner on a weak
// connection, to go and ask their own admin.

export type WallAudience =
  /** On the free-pass list (lib/paywall-allowlist.ts): full access, nothing to pay. */
  | 'free_pass'
  /** The team did not load. Say so; guess nothing. */
  | 'unknown'
  /** Can pay for the team. */
  | 'owner'
  /** On the team, but paying is for someone else. */
  | 'member';

export function resolveWallAudience(input: {
  freePass: boolean;
  team: { isOwnerOrAdmin: boolean } | null;
}): WallAudience {
  if (input.freePass) return 'free_pass';
  if (!input.team) return 'unknown';
  return input.team.isOwnerOrAdmin ? 'owner' : 'member';
}
