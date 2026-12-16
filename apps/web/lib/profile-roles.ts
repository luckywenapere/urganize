// The account roles a profiles row may hold. profiles_role_check in the
// database allows exactly these; keep the two lists the same.
export const PROFILE_ROLES = [
  'artist',
  'manager',
  'artist-team',
  'artist-manager',
  'team-member',
  'viewer',
  'curator',
] as const;

export type ProfileRole = (typeof PROFILE_ROLES)[number];

/** The role a new profile gets when none (or an unknown one) is given. */
export const DEFAULT_PROFILE_ROLE: ProfileRole = 'artist-manager';

export function isProfileRole(value: unknown): value is ProfileRole {
  return typeof value === 'string' && (PROFILE_ROLES as readonly string[]).includes(value);
}
