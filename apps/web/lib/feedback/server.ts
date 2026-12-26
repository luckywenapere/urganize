// SERVER ONLY. Feedback links (#1460): reading and writing the tables, access,
// tokens and signed links. The rules with no I/O live in ./rules.ts.
import { isArtistTakenDown } from '@/lib/artist-verification-server';
import { type Db, type Database } from '@/lib/supabase/database';

import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient, type User } from '@supabase/supabase-js';
import { decideReleaseAccess } from '@/lib/release-access';
import { buildReadOnlyResponse, loadWorkspaceAccessContext } from '@/lib/tasks-server';
import { listWorkspaceArtists, type WorkspaceArtist } from '@/lib/artists-server';
import { RELEASE_ASSETS_BUCKET, generateSignedUrl } from '@/lib/asset-helpers';
import {
  isAccess,
  isAudience,
  isLinkOpen,
  type FeedbackAccess,
  type FeedbackAudience,
} from './rules';

export const FEEDBACK_BUCKET = RELEASE_ASSETS_BUCKET;
/** A listener's audio link lasts long enough for one song and a replay. */
export const FEEDBACK_STREAM_TTL_SECONDS = 60 * 30;
export const FEEDBACK_COVER_TTL_SECONDS = 60 * 60 * 24;

/** Never the exact 'Not found.' (that string means "feature off" to UrgAns). */
export const PROJECT_NOT_FOUND = 'Project not found.';

const asRow = (value: unknown): Record<string, unknown> => (value || {}) as Record<string, unknown>;
const str = (value: unknown): string => (typeof value === 'string' ? value : '');
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

export function feedbackFolder(projectId: string): string {
  return `feedback/${projectId}/`;
}

/** An unguessable link token: 24 url-safe characters. */
export function newLinkToken(): string {
  return randomBytes(18).toString('base64url');
}

/** Who a listener is, as far as we ever know: a hash of the link and their browser's own random id. */
export function listenerKeyFor(token: string, clientId: string): string {
  return createHash('sha256').update(`${token}|${clientId}`).digest('hex').slice(0, 40);
}

/** A browser id the listener page sends: 8 to 64 url-safe characters. */
export function cleanClientId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.trim();
  return /^[A-Za-z0-9_-]{8,64}$/.test(clean) ? clean : null;
}

export function createServiceClient(): Db | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient<Database>(url, key);
}

// ── Row shapes ───────────────────────────────────────────────────────────────

export type ProjectRow = {
  id: string;
  ownerUserId: string;
  artistId: string;
  title: string;
  coverPath: string | null;
  access: FeedbackAccess;
  groupToken: string;
  groupAudience: FeedbackAudience;
  createdAt: string;
  deletedAt: string | null;
  /** The project this link belongs to (#1389): feedback is a button on a project now. */
  projectId: string | null;
};

export const PROJECT_COLUMNS =
  'id,owner_user_id,artist_id,title,cover_path,access,group_token,group_audience,created_at,deleted_at,project_id';

export function toProjectRow(value: unknown): ProjectRow {
  const row = asRow(value);
  return {
    id: str(row.id),
    ownerUserId: str(row.owner_user_id),
    artistId: str(row.artist_id),
    title: str(row.title),
    coverPath: str(row.cover_path) || null,
    access: isAccess(row.access) ? row.access : 'invite',
    groupToken: str(row.group_token),
    groupAudience: isAudience(row.group_audience) ? row.group_audience : 'fan',
    createdAt: str(row.created_at),
    deletedAt: str(row.deleted_at) || null,
    projectId: str(row.project_id) || null,
  };
}

export type TrackRow = {
  id: string;
  projectId: string;
  position: number;
  title: string;
  bpm: number | null;
  musicKey: string | null;
  hookSeconds: number | null;
  aiSummary: string | null;
  aiSummaryBasis: number | null;
};

export const TRACK_COLUMNS = 'id,project_id,position,title,bpm,music_key,hook_seconds,ai_summary,ai_summary_basis';

export function toTrackRow(value: unknown): TrackRow {
  const row = asRow(value);
  return {
    id: str(row.id),
    projectId: str(row.project_id),
    position: num(row.position) ?? 0,
    title: str(row.title),
    bpm: num(row.bpm),
    musicKey: str(row.music_key) || null,
    hookSeconds: num(row.hook_seconds),
    aiSummary: str(row.ai_summary) || null,
    aiSummaryBasis: num(row.ai_summary_basis),
  };
}

export type VersionRow = {
  id: string;
  trackId: string;
  versionNumber: number;
  audioPath: string;
  audioMime: string;
  durationSeconds: number | null;
  fileName: string;
  createdAt: string;
};

export const VERSION_COLUMNS = 'id,track_id,version_number,audio_path,audio_mime,duration_seconds,file_name,created_at';

export function toVersionRow(value: unknown): VersionRow {
  const row = asRow(value);
  return {
    id: str(row.id),
    trackId: str(row.track_id),
    versionNumber: num(row.version_number) ?? 1,
    audioPath: str(row.audio_path),
    audioMime: str(row.audio_mime),
    durationSeconds: num(row.duration_seconds),
    fileName: str(row.file_name),
    createdAt: str(row.created_at),
  };
}

export type InviteRow = {
  id: string;
  projectId: string;
  token: string;
  audience: FeedbackAudience;
  recipientName: string;
  recipientContact: string | null;
  createdAt: string;
  firstOpenedAt: string | null;
  lastOpenedAt: string | null;
  revokedAt: string | null;
};

export const INVITE_COLUMNS =
  'id,project_id,token,audience,recipient_name,recipient_contact,created_at,first_opened_at,last_opened_at,revoked_at';

export function toInviteRow(value: unknown): InviteRow {
  const row = asRow(value);
  return {
    id: str(row.id),
    projectId: str(row.project_id),
    token: str(row.token),
    audience: isAudience(row.audience) ? row.audience : 'ar',
    recipientName: str(row.recipient_name),
    recipientContact: str(row.recipient_contact) || null,
    createdAt: str(row.created_at),
    firstOpenedAt: str(row.first_opened_at) || null,
    lastOpenedAt: str(row.last_opened_at) || null,
    revokedAt: str(row.revoked_at) || null,
  };
}

/** The newest version of each track. */
export function latestVersions(versions: VersionRow[]): Map<string, VersionRow> {
  const latest = new Map<string, VersionRow>();
  for (const version of versions) {
    const current = latest.get(version.trackId);
    if (!current || version.versionNumber > current.versionNumber) latest.set(version.trackId, version);
  }
  return latest;
}

// ── Access for the team ──────────────────────────────────────────────────────

export type ArtistAccess = { error: NextResponse } | { artist: WorkspaceArtist; workspaceId: string };

/**
 * The artist, if it is on the caller's roster and the caller may act on it.
 * Resolved through the roster (the press kit rule), so an artist on another
 * team is indistinguishable from one that does not exist.
 */
export async function ensureArtistOnRoster(
  admin: Db,
  user: User,
  artistId: string,
  write: boolean
): Promise<ArtistAccess> {
  const access = await loadWorkspaceAccessContext(admin, user);
  const workspaceId = access.primaryWorkspaceId;
  const missing = { error: NextResponse.json({ error: 'That artist is not on your roster.' }, { status: 404 }) };
  if (!workspaceId) return missing;
  const roster = await listWorkspaceArtists(admin, workspaceId);
  const artist = roster.find((candidate) => candidate.id === artistId);
  if (!artist) return missing;
  const scopedArtistId = access.artistScopeByWorkspaceId[workspaceId] || null;
  if (scopedArtistId && scopedArtistId !== artist.id) return missing;
  if (write) {
    const ownerId = artist.ownerUserId || user.id;
    const role = ownerId === user.id ? 'owner' : access.memberRoleByOwnerId[ownerId];
    if (!role || role === 'guest') return { error: buildReadOnlyResponse() };
  }
  return { artist, workspaceId };
}

export type ProjectAccess = { error: NextResponse } | { project: ProjectRow };

/**
 * A project the caller may see (and change, when `write`). Reuses
 * decideReleaseAccess, which is generic in fact: an owner id and an artist id,
 * checked against the caller's memberships and artist scope. A project that
 * is not theirs answers 404, never 403, so nothing confirms it exists.
 */
export async function ensureProjectAccess(
  admin: Db,
  projectId: string,
  user: User,
  write: boolean
): Promise<ProjectAccess> {
  const notFound = { error: NextResponse.json({ error: PROJECT_NOT_FOUND }, { status: 404 }) };
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return notFound;
  const { data, error } = await admin
    .from('project_feedback')
    .select(PROJECT_COLUMNS)
    .eq('id', projectId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) {
    return { error: NextResponse.json({ error: 'Could not load the project.' }, { status: 500 }) };
  }
  if (!data) return notFound;
  const project = toProjectRow(data);
  const access = await loadWorkspaceAccessContext(admin, user);
  const decision = decideReleaseAccess({
    releaseOwnerId: project.ownerUserId,
    releaseArtistId: project.artistId,
    userId: user.id,
    access,
    write,
  });
  if (decision === 'not_found') return notFound;
  if (decision === 'read_only') return { error: buildReadOnlyResponse() };
  return { project };
}

// ── The listener's side ──────────────────────────────────────────────────────

export type ListenLink = {
  token: string;
  kind: 'person' | 'group';
  project: ProjectRow;
  invite: InviteRow | null;
  audience: FeedbackAudience;
};

/**
 * What a link token opens, or null for a link that does not exist, is closed,
 * or belongs to a deleted project. Never says which. Never throws.
 */
export async function resolveListenLink(admin: Db, token: string): Promise<ListenLink | null> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  try {
    const invite = await admin.from('feedback_invites').select(INVITE_COLUMNS).eq('token', token).maybeSingle();
    if (invite.data) {
      const row = toInviteRow(invite.data);
      const project = await admin.from('project_feedback').select(PROJECT_COLUMNS).eq('id', row.projectId).maybeSingle();
      if (!project.data) return null;
      const projectRow = toProjectRow(project.data);
      const open = isLinkOpen({
        kind: 'person',
        access: projectRow.access,
        projectDeleted: Boolean(projectRow.deletedAt),
        inviteRevoked: Boolean(row.revokedAt),
      });
      if (!open || (await isArtistTakenDown(admin, projectRow.artistId))) return null;
      return { token, kind: 'person', project: projectRow, invite: row, audience: row.audience };
    }
    const group = await admin.from('project_feedback').select(PROJECT_COLUMNS).eq('group_token', token).maybeSingle();
    if (!group.data) return null;
    const projectRow = toProjectRow(group.data);
    if (!isLinkOpen({ kind: 'group', access: projectRow.access, projectDeleted: Boolean(projectRow.deletedAt) })) {
      return null;
    }
    if (await isArtistTakenDown(admin, projectRow.artistId)) return null;
    return { token, kind: 'group', project: projectRow, invite: null, audience: projectRow.groupAudience };
  } catch {
    return null;
  }
}

/** The project's tracks with their current version, in order, only those with audio. */
export async function loadPlayableTracks(
  admin: Db,
  projectId: string
): Promise<Array<{ track: TrackRow; version: VersionRow }>> {
  const tracks = await admin
    .from('feedback_tracks')
    .select(TRACK_COLUMNS)
    .eq('project_id', projectId)
    .is('deleted_at', null)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });
  const rows = (tracks.data || []).map(toTrackRow);
  if (rows.length === 0) return [];
  const versions = await admin
    .from('feedback_versions')
    .select(VERSION_COLUMNS)
    .in('track_id', rows.map((row) => row.id));
  const latest = latestVersions((versions.data || []).map(toVersionRow));
  return rows
    .map((track) => ({ track, version: latest.get(track.id) }))
    .filter((entry): entry is { track: TrackRow; version: VersionRow } => Boolean(entry.version));
}

export async function signedAudioUrl(admin: Db, path: string): Promise<string | null> {
  return generateSignedUrl(admin, FEEDBACK_BUCKET, path, FEEDBACK_STREAM_TTL_SECONDS);
}

export async function signedCoverUrl(admin: Db, path: string | null): Promise<string | null> {
  if (!path) return null;
  return generateSignedUrl(admin, FEEDBACK_BUCKET, path, FEEDBACK_COVER_TTL_SECONDS);
}

/** A storage path is this project's own, so a body can never point at someone else's file. */
export function isOwnPath(projectId: string, path: unknown): path is string {
  return typeof path === 'string' && path.startsWith(feedbackFolder(projectId)) && !path.includes('..');
}

export function serverError(message: string, status = 500) {
  return NextResponse.json({ error: message }, { status });
}
