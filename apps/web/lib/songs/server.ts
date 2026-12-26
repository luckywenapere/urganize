// Songs you pick and pitch (#1501): reads and writes. Every query here runs on
// the service role, so callers check access first (app/api/songs/_shared.ts).
import type { Db } from '@/lib/supabase/database';

import { randomBytes } from 'node:crypto';
import { RELEASE_ASSETS_BUCKET, generateSignedUrl } from '@/lib/asset-helpers';
import type { SongStage } from '@/lib/next-records';
import { MAX_SONGS_PER_ROLLOUT, type SongFileSummary, type SongSummary } from './rules';

export const SONG_BUCKET = RELEASE_ASSETS_BUCKET;
export const SONGS_TABLE = 'record_songs';
export const SONG_FILES_TABLE = 'song_files';
/** Long enough for one song and a replay; asked again on every play. */
export const SONG_STREAM_TTL_SECONDS = 60 * 30;

type Row = Record<string, unknown>;
const text = (value: unknown): string => (typeof value === 'string' ? value : value == null ? '' : String(value));

/** An unguessable page key: 24 url-safe characters. */
export function newSongToken(): string {
  return randomBytes(18).toString('base64url');
}

export type SongRow = {
  id: string;
  workspaceId: string;
  recordId: string | null;
  releaseId: string | null;
  title: string;
  stage: SongStage;
};

const toSongRow = (row: Row): SongRow => ({
  id: text(row.id),
  workspaceId: text(row.workspace_id),
  recordId: row.record_id ? text(row.record_id) : null,
  releaseId: row.release_id ? text(row.release_id) : null,
  title: text(row.title),
  stage: (text(row.stage) || 'done') as SongStage,
});

const toFile = (row: Row): SongFileSummary => ({
  id: text(row.id),
  versionNumber: Number(row.version_number) || 1,
  durationSeconds: row.duration_seconds == null ? null : Number(row.duration_seconds) || null,
  fileName: text(row.file_name),
  token: text(row.listen_token),
});

export async function loadSongRow(admin: Db, songId: string): Promise<SongRow | null> {
  const { data } = await admin
    .from(SONGS_TABLE)
    .select('id,workspace_id,record_id,release_id,title,stage')
    .eq('id', songId)
    .maybeSingle();
  return data ? toSongRow(data as Row) : null;
}

/** The newest file of each song, keyed by song id. */
export async function newestFiles(admin: Db, songIds: string[]): Promise<Map<string, SongFileSummary>> {
  const out = new Map<string, SongFileSummary>();
  if (songIds.length === 0) return out;
  const { data } = await admin
    .from(SONG_FILES_TABLE)
    .select('id,song_id,version_number,duration_seconds,file_name,listen_token')
    .in('song_id', songIds)
    .order('version_number', { ascending: false });
  for (const row of (data ?? []) as Row[]) {
    const songId = text(row.song_id);
    if (!out.has(songId)) out.set(songId, toFile(row));
  }
  return out;
}

/**
 * A rollout's songs: the ones on it, plus the songs of the project that became
 * it (in case a link was never written), project order first.
 */
export async function listReleaseSongs(admin: Db, releaseId: string): Promise<SongSummary[] | null> {
  const [direct, records] = await Promise.all([
    admin.from(SONGS_TABLE).select('id,workspace_id,record_id,release_id,title,stage,position,created_at').eq('release_id', releaseId),
    admin.from('projects').select('id').eq('release_id', releaseId),
  ]);
  if (direct.error || records.error) return null;
  const recordIds = ((records.data ?? []) as Row[]).map((row) => text(row.id));
  let viaRecord: Row[] = [];
  if (recordIds.length) {
    const linked = await admin
      .from(SONGS_TABLE)
      .select('id,workspace_id,record_id,release_id,title,stage,position,created_at')
      .in('record_id', recordIds);
    if (linked.error) return null;
    viaRecord = (linked.data ?? []) as Row[];
  }
  const byId = new Map<string, Row>();
  for (const row of [...viaRecord, ...((direct.data ?? []) as Row[])]) byId.set(text(row.id), row);
  const rows = [...byId.values()].sort(
    (a, b) =>
      (Number(a.position) || 0) - (Number(b.position) || 0) || text(a.created_at).localeCompare(text(b.created_at))
  );
  const files = await newestFiles(admin, rows.map((row) => text(row.id)));
  return rows.map((row) => {
    const song = toSongRow(row);
    return { ...song, file: files.get(song.id) ?? null };
  });
}

/** Add a song straight to a rollout (a rollout made with no project). */
export async function addReleaseSong(
  admin: Db,
  input: { workspaceId: string; releaseId: string; title: string }
): Promise<{ ok: true; songId: string } | { ok: false; status: number; error: string }> {
  const existing = await listReleaseSongs(admin, input.releaseId);
  if (!existing) return { ok: false, status: 500, error: 'Could not load the songs.' };
  if (existing.length >= MAX_SONGS_PER_ROLLOUT) {
    return { ok: false, status: 409, error: `A drop holds up to ${MAX_SONGS_PER_ROLLOUT} songs.` };
  }
  const { data, error } = await admin
    .from(SONGS_TABLE)
    .insert({
      workspace_id: input.workspaceId,
      record_id: null,
      release_id: input.releaseId,
      title: input.title,
      // A song added at Pitch is finished: it is being sent to curators.
      stage: 'done',
      position: existing.length,
    })
    .select('id')
    .single();
  if (error || !data) return { ok: false, status: 500, error: 'Could not add the song.' };
  return { ok: true, songId: text((data as Row).id) };
}

/** Record an uploaded file as the song's next version. Retries once if two uploads race. */
export async function saveSongFile(
  admin: Db,
  input: {
    song: SongRow;
    path: string;
    mime: string;
    bytes: number;
    durationSeconds: number | null;
    fileName: string;
    userId: string;
  }
): Promise<{ ok: true; file: SongFileSummary } | { ok: false; error: string }> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { data: last } = await admin
      .from(SONG_FILES_TABLE)
      .select('version_number')
      .eq('song_id', input.song.id)
      .order('version_number', { ascending: false })
      .limit(1);
    const next = (Number(((last ?? []) as Row[])[0]?.version_number) || 0) + 1;
    const { data, error } = await admin
      .from(SONG_FILES_TABLE)
      .insert({
        workspace_id: input.song.workspaceId,
        song_id: input.song.id,
        version_number: next,
        audio_path: input.path,
        audio_mime: input.mime,
        audio_bytes: input.bytes,
        duration_seconds: input.durationSeconds,
        file_name: input.fileName.slice(0, 200) || 'song.mp3',
        listen_token: newSongToken(),
        created_by: input.userId,
      })
      .select('id,version_number,duration_seconds,file_name,listen_token')
      .single();
    if (!error && data) return { ok: true, file: toFile(data as Row) };
    if (error && error.code !== '23505') break;
  }
  return { ok: false, error: 'The song uploaded but did not save. Try again.' };
}

export type ListenSong = {
  title: string;
  artistName: string;
  versionNumber: number;
  durationSeconds: number | null;
  audioPath: string;
};

/** What the curator's page needs, from its token. Null when the file or song is gone. */
export async function loadListenSong(admin: Db, token: string): Promise<ListenSong | null> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const { data: file } = await admin
    .from(SONG_FILES_TABLE)
    .select('song_id,version_number,duration_seconds,audio_path')
    .eq('listen_token', token)
    .maybeSingle();
  if (!file) return null;
  const song = await loadSongRow(admin, text((file as Row).song_id));
  if (!song) return null;
  const artistName = await songArtistName(admin, song);
  return {
    title: song.title,
    artistName,
    versionNumber: Number((file as Row).version_number) || 1,
    durationSeconds: (file as Row).duration_seconds == null ? null : Number((file as Row).duration_seconds) || null,
    audioPath: text((file as Row).audio_path),
  };
}

/** The id of the artist a song belongs to, through its project or its rollout. */
export async function songArtistId(admin: Db, song: Pick<SongRow, 'recordId' | 'releaseId'>): Promise<string> {
  if (song.recordId) {
    const { data } = await admin.from('projects').select('artist_id').eq('id', song.recordId).maybeSingle();
    const id = text((data as Row | null)?.artist_id);
    if (id) return id;
  }
  if (!song.releaseId) return '';
  const { data } = await admin.from('releases').select('artist_id').eq('id', song.releaseId).maybeSingle();
  return text((data as Row | null)?.artist_id);
}

/** The artist a song belongs to, through its project or its rollout. '' when neither says. */
export async function songArtistName(admin: Db, song: SongRow): Promise<string> {
  let artistId = '';
  if (song.recordId) {
    const record = await admin.from('projects').select('artist_id').eq('id', song.recordId).maybeSingle();
    artistId = text((record.data as Row | null)?.artist_id);
  }
  let artistName = '';
  if (!artistId && song.releaseId) {
    const release = await admin.from('releases').select('artist_id,artist_name').eq('id', song.releaseId).maybeSingle();
    artistId = text((release.data as Row | null)?.artist_id);
    artistName = text((release.data as Row | null)?.artist_name);
  }
  if (artistId) {
    const artist = await admin.from('artists').select('name').eq('id', artistId).maybeSingle();
    artistName = text((artist.data as Row | null)?.name) || artistName;
  }
  return artistName;
}

export async function signedSongAudioUrl(admin: Db, path: string): Promise<string | null> {
  return generateSignedUrl(admin, SONG_BUCKET, path, SONG_STREAM_TTL_SECONDS);
}
