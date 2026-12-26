import { isEmbeddedArtistDown } from '@/lib/artist-verification';
import type { Db } from '@/lib/supabase/database';
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedAdmin } from '@/app/api/_shared/auth';
import { loadWorkspaceAccessContext } from '@/lib/tasks-server';
import {
  MAX_PITCH_NOTE_LENGTH,
  MAX_SONG_TITLE_LENGTH,
  isPitchPlatform,
  isPitchState,
  isValidSongUrl,
} from '@/lib/pitching';
import type { BrowsablePlaylist, SentPitch } from '@/types/pitching';
import { generateSignedUrl, generateThumbSignedUrls } from '@/lib/asset-helpers';
import { ASSET_SIGNED_URL_TTL_SECONDS, RELEASE_ASSETS_BUCKET } from '@/lib/asset-constants';

// Shared helpers for the team side of playlist pitching.
//
// No schema-missing fallback here on purpose: environments are assumed migrated
// (CLAUDE.md "Patterns being deprecated in v1"); a missing table surfaces as a
// normal 500. This module also never imports app/api/releases/_shared.ts, whose
// module carries the deprecated helpers the guard test freezes.

export {
  createAdminClient,
  requireAuthenticatedAdmin,
  requireActiveAuthenticatedUser,
} from '@/app/api/_shared/auth';

export const PITCHES_TABLE = 'playlist_pitches';
export const CURATOR_PLAYLISTS_TABLE = 'curator_playlists';
export const CURATOR_PROFILES_TABLE = 'curator_profiles';

/**
 * What the team sees about its own pitches.
 *
 * `release_id` is here for the team-wide list (2026-09-09): that read spans
 * every release, so a row has to say which one it belongs to. It is also what
 * the access filter keys off. Note the CURATOR's own columns are a different,
 * narrower set — see CURATOR_PITCH_COLUMNS in the curator route group, which
 * deliberately carries no release id at all.
 */
export const SENT_PITCH_COLUMNS =
  'id,release_id,playlist_id,playlist_name,curator_user_id,song_title,song_url,song_platform,note,status,curator_reply,pitcher_name,created_at,updated_at';

/**
 * What a paid pitch adds for the sending team: whether it was paid for and when
 * the curator's reply is due. Selected ONLY while curator pitch payments are
 * switched on, so the list keeps working on a database the payments migration
 * has not reached yet.
 */
export const SENT_PITCH_PAYMENT_COLUMNS = 'payment_kind,response_due_at';

export const sentPitchColumns = (withPayments: boolean): string =>
  withPayments ? `${SENT_PITCH_COLUMNS},${SENT_PITCH_PAYMENT_COLUMNS}` : SENT_PITCH_COLUMNS;

export const BROWSE_LIST_LIMIT = 200;
export const SENT_PITCH_LIST_LIMIT = 200;

export const isPitchingFeatureEnabled = (): boolean =>
  process.env.NEXT_PUBLIC_FEATURE_PITCHING === 'true';

export const flagOffResponse = () => NextResponse.json({ error: 'Not found.' }, { status: 404 });

/**
 * Auth for the team side. requireAuthenticatedAdmin already rejects curator
 * accounts (see blockCuratorAccount in app/api/_shared/auth.ts), so a playlist
 * owner cannot reach the browse or send routes at all.
 */
export async function requireTeamUser(request: NextRequest) {
  return requireAuthenticatedAdmin(request);
}

/**
 * Can this user see this release? Owner, or a member of a workspace whose owner
 * owns it — the same releaseOwnerIds model the releases list uses, so pitching
 * inherits whole-team visibility rather than inventing its own rule.
 *
 * 404 (never 403) when the release is missing or invisible: the caller should
 * not learn that a release they cannot see exists.
 */
export async function ensureReleaseVisible(
  adminClient: Db,
  releaseId: string,
  user: { id: string; email?: string | null }
): Promise<{ error: NextResponse } | { ownerUserId: string; artistName: string; title: string }> {
  const { data: release, error } = await adminClient
    .from('releases')
    .select('id,owner_user_id,artist_name,title,artists(verification_status)')
    .is('deleted_at', null)
    .eq('id', releaseId)
    .maybeSingle();

  if (error) {
    return {
      error: NextResponse.json(
        { error: error.message || 'Could not load drop.' },
        { status: 500 }
      ),
    };
  }
  if (!release || isEmbeddedArtistDown(release.artists)) {
    return { error: NextResponse.json({ error: 'Drop not found.' }, { status: 404 }) };
  }

  const ownerUserId = String(release.owner_user_id || '');
  if (ownerUserId !== user.id) {
    const access = await loadWorkspaceAccessContext(adminClient, user as never);
    if (!access.releaseOwnerIds.includes(ownerUserId)) {
      return { error: NextResponse.json({ error: 'Drop not found.' }, { status: 404 }) };
    }
  }

  return {
    ownerUserId,
    artistName: String(release.artist_name || ''),
    title: String(release.title || ''),
  };
}

/**
 * A playlist as a browsing team sees it. `price` is passed only while curator
 * pitch payments are switched on: its presence adds the two price keys, and its
 * absence leaves the payload exactly what it was before payments existed.
 */
export const toBrowsablePlaylist = (
  row: Record<string, unknown>,
  curatorName: string,
  price?: { priceKobo: number | null; responseWindowHours: number } | null,
  curatorPhotoUrl: string | null = null
): BrowsablePlaylist => {
  const playlist: BrowsablePlaylist = {
    id: String(row.id || ''),
    name: typeof row.name === 'string' ? row.name : '',
    curatorName,
    curatorPhotoUrl,
    platform: isPitchPlatform(row.platform) ? row.platform : 'other',
    genres: Array.isArray(row.genres) ? row.genres.map((tag) => String(tag)) : [],
    followerCount: typeof row.follower_count === 'number' ? row.follower_count : null,
    url: typeof row.url === 'string' ? row.url : '',
  };
  // Pitch on credits (URG-345): the tier, only when the column was selected.
  if ('credit_price' in row) {
    const credits = Number(row.credit_price);
    playlist.creditPrice = Number.isFinite(credits) && credits > 0 ? Math.floor(credits) : 0;
  }
  if (price) {
    playlist.pitchPriceKobo = price.priceKobo;
    playlist.responseWindowHours = price.priceKobo === null ? null : price.responseWindowHours;
  }
  return playlist;
};

/**
 * One pitch as the sending team sees it.
 *
 * `releaseTitle` is passed in rather than read off the row: a pitch stores the
 * SONG title and the artist name, never the release's own title, so the caller
 * resolves it — from the release it already loaded (the per-release list) or
 * from one lookup over the set (the team-wide list). Null means the release was
 * deleted after the pitch went out; `release_id` is `on delete set null`, so
 * the pitch legitimately outlives it and the UI says so rather than hiding it.
 */
export const toSentPitch = (
  row: Record<string, unknown>,
  curatorName: string,
  releaseTitle: string | null = null,
  payment?: { priceKobo: number | null } | null,
  curatorPhotoUrl: string | null = null
): SentPitch => {
  const pitch: SentPitch = {
    id: String(row.id || ''),
    releaseId: row.release_id ? String(row.release_id) : null,
    releaseTitle,
    playlistId: row.playlist_id ? String(row.playlist_id) : null,
    playlistName: typeof row.playlist_name === 'string' ? row.playlist_name : '',
    curatorName,
    curatorPhotoUrl,
    songTitle: typeof row.song_title === 'string' ? row.song_title : '',
    songUrl: typeof row.song_url === 'string' ? row.song_url : '',
    songPlatform: isPitchPlatform(row.song_platform) ? row.song_platform : null,
    note: typeof row.note === 'string' ? row.note : '',
    // Every state, including the two only the system sets. Reading an unpaid
    // or refunded pitch as 'new' would tell a team a curator has it when no
    // curator does.
    status: isPitchState(row.status) ? row.status : 'new',
    reply: typeof row.curator_reply === 'string' && row.curator_reply ? row.curator_reply : null,
    pitcherName: typeof row.pitcher_name === 'string' ? row.pitcher_name : '',
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
  // Payment fields only when they were selected, so the payload is unchanged
  // with pitch payments switched off.
  if ('payment_kind' in row) {
    const paid = row.payment_kind === 'paid';
    // A pitch paid with credits (URG-345) keeps paymentKind 'free' so none of
    // the Paystack UI (Pay now, Remove, receipts) ever reaches it; it is told
    // apart by creditsCharged, and it has a reply deadline like a paid one.
    const credits = row.payment_kind === 'credits';
    pitch.paymentKind = paid ? 'paid' : 'free';
    pitch.responseDueAt = (paid || credits) && typeof row.response_due_at === 'string' ? row.response_due_at : null;
    pitch.priceKobo = paid ? payment?.priceKobo ?? null : null;
  }
  if ('credits_charged' in row) {
    const charged = Number(row.credits_charged);
    pitch.creditsCharged = Number.isFinite(charged) && charged > 0 ? Math.floor(charged) : 0;
  }
  return pitch;
};

/**
 * The song fields of a pitch, validated once for both ways of sending one: the
 * free POST /api/pitching/pitches and the paid POST /api/pitching/quote.
 */
export function parsePitchSongFields(
  payload: Record<string, unknown>
): { error: NextResponse } | { songTitle: string; songUrl: string; note: string } {
  const songTitle = typeof payload.songTitle === 'string' ? payload.songTitle.trim() : '';
  if (!songTitle) {
    return { error: NextResponse.json({ error: 'Add the song title.' }, { status: 400 }) };
  }
  if (songTitle.length > MAX_SONG_TITLE_LENGTH) {
    return {
      error: NextResponse.json(
        { error: `Song title must be under ${MAX_SONG_TITLE_LENGTH} characters.` },
        { status: 400 }
      ),
    };
  }

  const songUrl = typeof payload.songUrl === 'string' ? payload.songUrl.trim() : '';
  if (!isValidSongUrl(songUrl)) {
    return {
      error: NextResponse.json({ error: 'Add a link to the song, starting with https.' }, { status: 400 }),
    };
  }

  const note = typeof payload.note === 'string' ? payload.note.trim() : '';
  if (note.length > MAX_PITCH_NOTE_LENGTH) {
    return {
      error: NextResponse.json(
        { error: `Keep the note under ${MAX_PITCH_NOTE_LENGTH} characters.` },
        { status: 400 }
      ),
    };
  }

  return { songTitle, songUrl, note };
}

/** The name the curator sees on the card. Falls back to the email handle. */
export async function resolvePitcherName(
  adminClient: Db,
  user: { id: string; email?: string | null }
): Promise<string> {
  const { data } = await adminClient
    .from('profiles')
    .select('name')
    .eq('id', user.id)
    .maybeSingle();

  const name = typeof data?.name === 'string' ? data.name.trim() : '';
  if (name) return name.slice(0, 120);
  const handle = String(user.email || '').split('@')[0];
  return (handle || 'A manager').slice(0, 120);
}

/**
 * Curator display names for a set of user ids.
 *
 * A separate query rather than a PostREST embed: curator_profiles and the tables
 * pointing at it both reference auth.users, and there is no FK between them for
 * the embed syntax to traverse.
 */
/**
 * The public page handle per curator, only for curators who have PUBLISHED
 * their page (#1546). Crew uses it to open a rollout's Pitch tab
 * narrowed to one curator, the same way their public page does. A published
 * slug is already public; an unpublished one never leaves this function.
 * Errors and a database without the column answer an empty map.
 */
export async function loadPublishedCuratorSlugs(
  adminClient: Db,
  curatorUserIds: string[]
): Promise<Map<string, string>> {
  const slugs = new Map<string, string>();
  const ids = Array.from(new Set(curatorUserIds.filter(Boolean)));
  if (!ids.length) return slugs;
  try {
    const { data, error } = await adminClient
      .from(CURATOR_PROFILES_TABLE)
      .select('user_id,slug,published_at')
      .in('user_id', ids)
      .not('published_at', 'is', null);
    if (error) return slugs;
    for (const row of (data || []) as Array<Record<string, unknown>>) {
      const slug = typeof row.slug === 'string' ? row.slug.trim() : '';
      if (slug) slugs.set(String(row.user_id || ''), slug);
    }
  } catch {
    // The browse stands on its own.
  }
  return slugs;
}

export async function loadCuratorNames(
  adminClient: Db,
  curatorUserIds: string[]
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const ids = Array.from(new Set(curatorUserIds.filter(Boolean)));
  if (!ids.length) return names;
  const { data } = await adminClient
    .from(CURATOR_PROFILES_TABLE)
    .select('user_id,display_name')
    .in('user_id', ids);
  for (const row of (data || []) as Array<Record<string, unknown>>) {
    names.set(String(row.user_id || ''), String(row.display_name || ''));
  }
  return names;
}

/**
 * A signed photo URL per curator, for the picture grid on the Pitch screen
 * (2026-10-11, founder: "images of the curators first in a grid like a menu").
 *
 * The curator profile says the display name is what teams see beside every
 * playlist; the photo is the same kind of thing, chosen by her for exactly that.
 * Only the SIGNED URL leaves this function, never the storage path, the same
 * rule the public curator page follows. A curator with no photo is simply
 * missing from the map and the tile shows her initials.
 *
 * Every tile shows her small, so it reads the 384px copy (lib/image-thumb.ts)
 * in one batched call and falls back to the original for older uploads.
 */
export async function loadCuratorPhotoUrls(
  adminClient: Db,
  curatorUserIds: string[]
): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  const ids = Array.from(new Set(curatorUserIds.filter(Boolean)));
  if (!ids.length) return urls;
  const { data } = await adminClient
    .from(CURATOR_PROFILES_TABLE)
    .select('user_id,photo_path')
    .in('user_id', ids);
  const rows = ((data || []) as Array<Record<string, unknown>>).filter(
    (row) => typeof row.photo_path === 'string' && row.photo_path
  );
  const thumbs = await generateThumbSignedUrls(
    adminClient,
    RELEASE_ASSETS_BUCKET,
    rows.map((row) => String(row.photo_path)),
    ASSET_SIGNED_URL_TTL_SECONDS
  );
  await Promise.all(
    rows.map(async (row) => {
      const path = String(row.photo_path);
      const signed =
        thumbs.get(path) ??
        (await generateSignedUrl(adminClient, RELEASE_ASSETS_BUCKET, path, ASSET_SIGNED_URL_TTL_SECONDS));
      if (signed) urls.set(String(row.user_id || ''), signed);
    })
  );
  return urls;
}
