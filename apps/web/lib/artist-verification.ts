// Artist verification (2026-11-25, issue #1390, founder approved the mock).
//
// Every artist has a status and starts as pending. Planning always works. Since
// #1853 two things wait until an admin has verified the artist: putting a song
// on sale and opening a new public page. Nothing happens by itself. The one
// status that hides an artist, 'taken_down', can only be set by an admin, by
// hand. Pure: no IO, so the screens, the routes and the tests all read one set
// of rules.

/** Where a team can send proof when it has no screenshot. */
export const PROOF_EMAIL = 'contact@urganize.co';

export const ARTIST_VERIFICATION_STATUSES = ['unverified', 'checking', 'needs_fix', 'verified', 'taken_down'] as const;
export type ArtistVerificationStatus = (typeof ARTIST_VERIFICATION_STATUSES)[number];

export const VERIFICATION_PROVIDERS = ['spotify', 'apple'] as const;
export type VerificationProvider = (typeof VERIFICATION_PROVIDERS)[number];

export const PROVIDER_LABEL: Record<VerificationProvider, string> = {
  spotify: 'Spotify for Artists',
  apple: 'Apple Music for Artists',
};

export type VerificationSender = 'artist' | 'manager';

/** Where a screenshot is stored: the artist's own folder in the private bucket. */
export const verificationPathPrefix = (artistId: string): string => `artist/${artistId}/verification/`;

/** A status read from the database. Anything unknown is "not verified": the
 *  safe answer is never "verified". */
export function parseVerificationStatus(value: unknown): ArtistVerificationStatus {
  return typeof value === 'string' && (ARTIST_VERIFICATION_STATUSES as readonly string[]).includes(value)
    ? (value as ArtistVerificationStatus)
    : 'unverified';
}

export function parseProvider(value: unknown): VerificationProvider | null {
  return typeof value === 'string' && (VERIFICATION_PROVIDERS as readonly string[]).includes(value)
    ? (value as VerificationProvider)
    : null;
}

export function parseSender(value: unknown): VerificationSender {
  return value === 'artist' ? 'artist' : 'manager';
}

/** Somebody signed in as an artist is the artist; everyone else sending is the
 *  manager. The admin queue shows which. */
export function senderFromRole(role: unknown): VerificationSender {
  return role === 'artist' ? 'artist' : 'manager';
}

export function statusLabel(status: ArtistVerificationStatus): string {
  switch (status) {
    case 'verified':
      return 'Verified artist';
    case 'checking':
      return 'Proof sent';
    case 'needs_fix':
      return 'Needs new proof';
    case 'taken_down':
      return 'Taken down';
    default:
      return 'Pending verification';
  }
}

export type VerificationBanner = {
  title: string;
  body: string;
  /** Null when there is nothing for the person to do. */
  button: string | null;
};

/**
 * What the banner says. Null once verified: the badge takes over. The words
 * avoid gendered pronouns because the app does not know who an artist is.
 */
export function bannerFor(
  status: ArtistVerificationStatus,
  artistName: string,
  note: string | null | undefined
): VerificationBanner | null {
  const reason = typeof note === 'string' ? note.trim() : '';
  switch (status) {
    case 'verified':
      return null;
    case 'checking':
      return {
        title: `We are checking ${artistName}`,
        body: 'You can keep planning. You will get an email when we have looked.',
        button: null,
      };
    case 'needs_fix':
      return {
        title: 'We need better proof',
        body: reason || 'Send a new one that shows the artist name at the top.',
        button: 'Send new proof',
      };
    case 'taken_down':
      return {
        title: `We took ${artistName} down`,
        body: reason || 'Send a screenshot and we will check again.',
        button: 'Send proof',
      };
    default:
      return {
        title: `Verify ${artistName}`,
        body: `Show us you are ${artistName}, or that you manage them. You can plan now. Selling songs and your public page open once we have checked.`,
        button: 'Send proof',
      };
  }
}

/** The status after a screenshot is sent, or null when sending makes no sense
 *  (one is already being checked, or the artist is verified). A taken-down
 *  artist stays taken down until an admin decides. */
export function nextStatusAfterSubmit(current: ArtistVerificationStatus): ArtistVerificationStatus | null {
  if (current === 'unverified' || current === 'needs_fix') return 'checking';
  if (current === 'taken_down') return 'taken_down';
  return null;
}

export type VerificationAction = 'approve' | 'ask_again' | 'remove_badge' | 'take_down' | 'bring_back';

/** The kinds of email the team gets. 'received' is sent when a screenshot
 *  arrives; the rest follow an admin action. */
export type VerificationEmailKind =
  | 'received'
  | 'approved'
  | 'needs_fix'
  | 'badge_removed'
  | 'taken_down'
  | 'brought_back';

export type ActionResult =
  | { ok: true; status: ArtistVerificationStatus; email: VerificationEmailKind }
  | { ok: false; error: string };

/** What an admin action does to a status, or why it cannot. */
export function applyVerificationAction(
  current: ArtistVerificationStatus,
  action: VerificationAction,
  note: string | null | undefined
): ActionResult {
  const hasNote = typeof note === 'string' && note.trim().length > 0;
  switch (action) {
    case 'approve':
      // Proof can also arrive by email, so there may be no screenshot here (#1853).
      if (current === 'verified') return { ok: false, error: 'This artist is already verified.' };
      return { ok: true, status: 'verified', email: 'approved' };
    case 'ask_again':
      if (current !== 'checking') return { ok: false, error: 'This artist has no screenshot being checked.' };
      if (!hasNote) return { ok: false, error: 'Say what was wrong with the screenshot.' };
      return { ok: true, status: 'needs_fix', email: 'needs_fix' };
    case 'remove_badge':
      if (current !== 'verified') return { ok: false, error: 'Only a verified artist has a badge to remove.' };
      return { ok: true, status: 'unverified', email: 'badge_removed' };
    case 'take_down':
      if (current === 'taken_down') return { ok: false, error: 'This artist is already taken down.' };
      if (!hasNote) return { ok: false, error: 'Give the team a reason.' };
      return { ok: true, status: 'taken_down', email: 'taken_down' };
    case 'bring_back':
      if (current !== 'taken_down') return { ok: false, error: 'This artist is not taken down.' };
      return { ok: true, status: 'unverified', email: 'brought_back' };
    default:
      return { ok: false, error: 'Unknown action.' };
  }
}

/** Only a taken-down artist is hidden. */
export function isHiddenStatus(status: ArtistVerificationStatus): boolean {
  return status === 'taken_down';
}

/** An artist read beside a release: `artists(verification_status)`. */
export type VerificationEmbed = { verification_status: string | null } | { verification_status: string | null }[] | null;

export function isEmbeddedArtistDown(embed: unknown): boolean {
  const artist = (Array.isArray(embed) ? embed[0] : embed) as { verification_status?: unknown } | null | undefined;
  return isHiddenStatus(parseVerificationStatus(artist?.verification_status));
}

/** Planning, import, covers, UPC and ISRC, and smart links work for every
 *  status except taken down. */
export function canPlan(status: ArtistVerificationStatus): boolean {
  return !isHiddenStatus(status);
}

/** Whether a song may be on sale, or a public page be open. A new one waits
 *  for a verified artist; one that already exists stays until a take down. */
export function canGoPublic(status: ArtistVerificationStatus, alreadyOpen: boolean): boolean {
  if (isHiddenStatus(status)) return false;
  return alreadyOpen || status === 'verified';
}

/** What a sheet needs to say an artist is not verified yet. */
export type ArtistLock = { artistId: string; artistName: string; status: ArtistVerificationStatus };

export type LockCopy = { title: string; body: string; canSendProof: boolean };

/** The sheet somebody sees when they try to sell before the artist is verified. */
export function sellLockCopy(lock: ArtistLock, songTitle: string): LockCopy {
  if (lock.status === 'taken_down') {
    return {
      title: `We took ${lock.artistName} down`,
      body: 'Songs cannot be sold while the artist is down.',
      canSendProof: true,
    };
  }
  return {
    title: `Sell ${songTitle} once ${lock.artistName} is verified`,
    body:
      lock.status === 'checking'
        ? `We are checking ${lock.artistName} now. You will get an email when we have looked.`
        : 'Fans pay real money, so we check the artist first.',
    canSendProof: lock.status !== 'checking',
  };
}

const sameName = (value: string): string =>
  value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** The status after a rename. We checked the old name, so a verified artist with
 *  a really new name is pending again; case, spaces and accents do not count. */
export function statusAfterRename(
  current: ArtistVerificationStatus,
  oldName: string,
  newName: string
): ArtistVerificationStatus {
  const same = sameName(oldName) === sameName(newName) && sameName(newName) !== '';
  return current === 'verified' && !same ? 'unverified' : current;
}

export type RosterEntry = {
  artistId: string;
  artistName: string;
  workspaceId: string;
  teamName: string;
  status: ArtistVerificationStatus;
  linked: { spotify: string | null; apple: string | null; deezer: string | null };
};

/** The other teams that hold the same artist: the same streaming profile, or
 *  the same name. Shown to an admin as something to check, never acted on. */
export function otherTeamsWith(entry: RosterEntry, all: RosterEntry[]): Array<{ teamName: string; verified: boolean }> {
  const name = sameName(entry.artistName);
  const { spotify, apple, deezer } = entry.linked;
  const teams = new Map<string, { teamName: string; verified: boolean }>();
  for (const other of all) {
    if (other.workspaceId === entry.workspaceId || isHiddenStatus(other.status)) continue;
    const same =
      (name !== '' && sameName(other.artistName) === name) ||
      (spotify !== null && other.linked.spotify === spotify) ||
      (apple !== null && other.linked.apple === apple) ||
      (deezer !== null && other.linked.deezer === deezer);
    if (!same) continue;
    const verified = other.status === 'verified' || Boolean(teams.get(other.workspaceId)?.verified);
    teams.set(other.workspaceId, { teamName: other.teamName || 'A team with no name', verified });
  }
  return [...teams.values()];
}
