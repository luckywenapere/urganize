import { type Db, type TableInsert } from '@/lib/supabase/database';
import { isProjectType, isStageForType, startingTypeAndStage, typeAndStageForNewRecord, type ProjectStage, type ProjectType } from '@/lib/projects/types';
import { mergeProjectDetails, parseProjectDetails, readProjectDetails } from '@/lib/projects/details';
import { seedRelationship } from '@/lib/relationships-server';
import { changesPlan } from '@/lib/shows/plan';
import { syncShowPlan } from '@/lib/shows/plan-server';
import { lessonForShow, type ShowLesson } from '@/lib/shows/debrief';
import { removePhotoObject, signPhotoPath } from '@/lib/profile-photo-server';
import {
  isOpenRecord,
  lagosToday,
  OPEN_RECORD_STATUSES,
  orderSessions,
  songStartsMaking,
  summarizeRecord,
  type NextRecord,
  type RecordFeedback,
  type OpenRecordStatus,
  type RecordKind,
  type RecordPatch,
  type RecordSession,
  type RecordSong,
  type RecordStatus,
  type RecordSummary,
  type SessionInput,
  type SessionStatus,
  type SongStage,
  type SongVideo,
} from '@/lib/next-records';
import { checklistSeedRows, furthestSongStage } from '@/lib/song-checklist';
import { newestFiles } from '@/lib/songs/server';
import {
  pickRecordAsk,
  pickSessionToCheck,
  pickWhatsNext,
  type AskRelease,
  type RecordAsk,
  type SessionCheckAsk,
} from '@/lib/home/record-ask';

// Reads and writes for the next record (2026-10-27). Every function takes the
// team's workspace id from the route's gate (app/api/records/_shared.ts), never
// from the request, and filters on it, so a record on another team reads as
// one that does not exist. See docs/notes/2026-10-27-next-record.md.

export const RECORDS_TABLE = 'projects';
export const RECORD_SONGS_TABLE = 'record_songs';
export const RECORD_SESSIONS_TABLE = 'record_sessions';
export const RECORD_SESSION_PEOPLE_TABLE = 'record_session_people';
export const RECORD_SESSION_SONGS_TABLE = 'record_session_songs';
const TEAM_RELATIONSHIPS_TABLE = 'team_relationships';
const TASKS_TABLE = 'tasks';
const WORKSPACE_MEMBERS_TABLE = 'workspace_members';

type Row = Record<string, unknown>;
const text = (value: unknown) => (typeof value === 'string' ? value : '');

export type RecordsResult<T> = { ok: true; value: T } | { ok: false; status: number; error: string };
const fail = (status: number, error: string): { ok: false; status: number; error: string } => ({ ok: false, status, error });

/** The artist must be on this team; a scoped teammate only reaches their own artist. */
export async function findTeamArtist(
  admin: Db,
  workspaceId: string,
  artistId: string
): Promise<{ id: string; name: string } | null> {
  const { data } = await admin
    .from('artists')
    .select('id,name')
    .eq('id', artistId)
    .eq('workspace_id', workspaceId)
    .maybeSingle();
  return data ? { id: text((data as Row).id), name: text((data as Row).name) } : null;
}

/**
 * Idea moves to Making the first time work starts (2026-11-04, #1074): a song
 * past its Idea stage, or a session saved. Conditional on 'idea', so it never
 * moves a project back and never touches a planned or dropped one. Best
 * effort: the work itself is already saved, so a failure here is logged and
 * the project simply stays an idea until the next change.
 */
export async function startMakingIfIdea(admin: Db, workspaceId: string, recordId: string): Promise<void> {
  const { error } = await admin
    .from(RECORDS_TABLE)
    .update({ status: 'making', type: 'song', stage: 'writing' })
    .eq('id', recordId)
    .eq('workspace_id', workspaceId)
    .eq('status', 'idea');
  if (error) console.error('[next-record] work started but the project stayed an idea:', error.message);
}

/**
 * The song checklist on a project (2026-11-11, #1143): adds whichever of the
 * fifteen tasks the project does not have yet, ticked up to the song's stage
 * (the stage given, else the furthest song). A title already on the project is
 * never added twice, so calling it again adds nothing. Only an open project
 * (Idea or Making) takes tasks, the same rule as the add-a-task route.
 */
export async function seedSongChecklist(
  admin: Db,
  input: { workspaceId: string; recordId: string; userId: string; stage?: SongStage }
): Promise<RecordsResult<{ added: number }>> {
  const [record, songs, tasks] = await Promise.all([
    admin.from(RECORDS_TABLE).select('status').eq('workspace_id', input.workspaceId).eq('id', input.recordId).maybeSingle(),
    admin.from(RECORD_SONGS_TABLE).select('stage').eq('workspace_id', input.workspaceId).eq('record_id', input.recordId),
    admin.from(TASKS_TABLE).select('title').eq('workspace_id', input.workspaceId).eq('record_id', input.recordId),
  ]);
  if (record.error || songs.error || tasks.error) return fail(500, 'Could not add the checklist.');
  if (!record.data) return fail(404, 'Record not found.');
  if (!isOpenRecord(text((record.data as Row).status) as RecordStatus)) {
    return fail(409, 'This project already has its drop.');
  }
  const stage =
    input.stage ?? furthestSongStage(((songs.data ?? []) as Row[]).map((row) => ({ stage: text(row.stage) as SongStage })));
  const rows = checklistSeedRows({
    stage,
    existingTitles: ((tasks.data ?? []) as Row[]).map((row) => text(row.title)),
  });
  if (rows.length === 0) return { ok: true, value: { added: 0 } };
  const now = new Date().toISOString();
  const { error } = await admin.from(TASKS_TABLE).insert(
    rows.map((row): TableInsert<'tasks'> => ({
      workspace_id: input.workspaceId,
      record_id: input.recordId,
      release_id: null,
      created_by: input.userId,
      // Nobody yet: the team decides who does what, as with suggestions.
      assigned_to_user_id: null,
      title: row.title,
      description: row.description,
      status: row.status,
      priority: 'none',
      state: 'idea',
      dependencies: [],
      auto_generated: true,
      metadata: { checklist: { list: 'song', key: row.key, group: row.group, position: row.position } },
      updated_at: now,
    }))
  );
  if (error) return fail(500, 'Could not add the checklist.');
  return { ok: true, value: { added: rows.length } };
}

/** Projects still open (Idea or Making) for one artist, as the artist page's rows. */
export async function listArtistRecords(
  admin: Db,
  workspaceId: string,
  artistId: string
): Promise<RecordsResult<RecordSummary[]>> {
  const { data, error } = await admin
    .from(RECORDS_TABLE)
    .select('id')
    .eq('workspace_id', workspaceId)
    .eq('artist_id', artistId)
    .in('status', [...OPEN_RECORD_STATUSES])
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) return fail(500, 'Could not load the records.');
  const ids = ((data ?? []) as Row[]).map((row) => text(row.id));
  const records = await loadRecords(admin, workspaceId, ids);
  if (!records) return fail(500, 'Could not load the records.');
  const today = lagosToday();
  return { ok: true, value: records.map((record) => summarizeRecord(record, today)) };
}

export async function createRecord(
  admin: Db,
  input: {
    workspaceId: string;
    artistId: string;
    userId: string;
    title: string;
    kind: RecordKind | null;
    idea: string;
    /** Idea or Making; Making when left out, as before the Idea stage. */
    status?: OpenRecordStatus;
    /** Where the first song is, so the checklist starts ticked up to it. */
    songStage?: SongStage;
    /** What kind of project (#1389); absent keeps the status-only meaning. */
    type?: ProjectType;
    /** The song project a video or deal is for. */
    linkedProjectId?: string | null;
  }
): Promise<RecordsResult<NextRecord>> {
  // A video or deal "for" a song: only another project of the same artist.
  let linkedProjectId: string | null = null;
  if (input.linkedProjectId) {
    const link = await admin
      .from(RECORDS_TABLE)
      .select('id')
      .eq('id', input.linkedProjectId)
      .eq('workspace_id', input.workspaceId)
      .eq('artist_id', input.artistId)
      .maybeSingle();
    if (link.error) return fail(500, 'Could not start the project.');
    if (!link.data) return fail(404, 'That song was not found.');
    linkedProjectId = input.linkedProjectId;
  }
  const { data, error } = await admin
    .from(RECORDS_TABLE)
    .insert({
      workspace_id: input.workspaceId,
      artist_id: input.artistId,
      title: input.title,
      kind: input.kind,
      idea: input.idea,
      status: input.status ?? 'making',
      ...(input.type ? startingTypeAndStage(input.type, input.songStage) : typeAndStageForNewRecord(input.status ?? 'making', input.songStage)),
      linked_project_id: linkedProjectId,
      created_by: input.userId,
    })
    .select('id')
    .single();
  if (error || !data) return fail(500, 'Could not start the record.');
  const recordId = text((data as Row).id);
  // A show gets its prep plan once it has a day (#1623), never the song list.
  if (input.type === 'show') return readRecord(admin, input.workspaceId, recordId);
  // Best effort: the project exists either way, and its page offers the
  // checklist again when none of it is there. A video or deal has no song
  // checklist (#1389): recording and mixing tasks mean nothing on a shoot.
  if (input.type !== 'video' && input.type !== 'deal') {
    const seeded = await seedSongChecklist(admin, {
      workspaceId: input.workspaceId,
      recordId,
      userId: input.userId,
      stage: input.songStage ?? 'idea',
    });
    if (!seeded.ok) console.error('[next-record] project started without its checklist:', seeded.error);
  }
  return readRecord(admin, input.workspaceId, recordId);
}

/** One record with its songs and sessions, or 404 when it is not this team's. */
export async function readRecord(
  admin: Db,
  workspaceId: string,
  recordId: string
): Promise<RecordsResult<NextRecord>> {
  const records = await loadRecords(admin, workspaceId, [recordId]);
  if (!records) return fail(500, 'Could not load the record.');
  if (!records[0]) return fail(404, 'Record not found.');
  const [feedback, linkedProject, video, showLesson] = await Promise.all([
    loadFeedbackSummary(admin, records[0]),
    loadLinkedProject(admin, workspaceId, records[0].linkedProjectId),
    records[0].type === 'song' ? loadSongVideo(admin, workspaceId, recordId) : Promise.resolve(null),
    records[0].type === 'show' ? loadShowLesson(admin, workspaceId, records[0]) : Promise.resolve(null),
  ]);
  return { ok: true, value: { ...records[0], feedback, linkedProject, video, showLesson } };
}

/** What the artist said to change at their last show (#1678), for this one.
 *  Never fails the page: a read error just shows no lesson. */
async function loadShowLesson(admin: Db, workspaceId: string, show: NextRecord): Promise<ShowLesson | null> {
  const { data, error } = await admin
    .from(RECORDS_TABLE)
    .select('id,details')
    .eq('workspace_id', workspaceId)
    .eq('artist_id', show.artistId)
    .eq('type', 'show')
    .neq('id', show.id)
    .not('details->>debrief_change', 'is', null)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error || !data) return null;
  const day = typeof show.details.show_date === 'string' ? show.details.show_date : null;
  return lessonForShow(
    show.id,
    day,
    (data as Row[]).map((row) => ({ id: String(row.id), details: (row.details ?? {}) as Record<string, unknown> }))
  );
}

/** A song's music video (#1618): the newest open video project made for it.
 *  Never fails the page: a read error just shows "Add a video". */
async function loadSongVideo(admin: Db, workspaceId: string, songId: string): Promise<SongVideo | null> {
  const { data } = await admin
    .from(RECORDS_TABLE)
    .select('id,stage,details')
    .eq('workspace_id', workspaceId)
    .eq('linked_project_id', songId)
    .eq('type', 'video')
    .neq('status', 'dropped')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const row = data as Row | null;
  if (!row) return null;
  const stage = text(row.stage);
  return {
    id: text(row.id),
    stage: stage && isStageForType('video', stage) ? (stage as ProjectStage) : null,
    details: readProjectDetails('video', row.details),
  };
}

/** The project this one is for (a video's song), so the page can name it. */
async function loadLinkedProject(admin: Db, workspaceId: string, id: string | null): Promise<{ id: string; title: string } | null> {
  if (!id) return null;
  const { data } = await admin.from(RECORDS_TABLE).select('id,title').eq('id', id).eq('workspace_id', workspaceId).maybeSingle();
  const row = data as Row | null;
  return row ? { id: text(row.id), title: text(row.title) } : null;
}

/**
 * The project's feedback link and what came back (#1389). Never fails the
 * page: a read error just leaves the card on its first-time wording.
 *
 * Takes a record that loadRecords already read on the team, never a bare id:
 * the feedback tables have no workspace_id, so the team check is that read.
 */
async function loadFeedbackSummary(admin: Db, record: NextRecord): Promise<RecordFeedback | null> {
  const link = await admin
    .from('project_feedback')
    .select('id')
    .eq('project_id', record.id)
    .is('deleted_at', null)
    .limit(1)
    .maybeSingle();
  const id = (link.data as Row | null)?.id;
  if (link.error || !id) return null;
  const feedbackId = text(id);
  const [tracks, plays, responses, reactions] = await Promise.all([
    admin.from('feedback_tracks').select('id', { count: 'exact', head: true }).eq('project_id', feedbackId).is('deleted_at', null),
    admin.from('feedback_plays').select('listener_key').eq('project_id', feedbackId).limit(2000),
    admin.from('feedback_responses').select('updated_at').eq('project_id', feedbackId).not('sent_at', 'is', null).limit(500),
    admin.from('feedback_reactions').select('created_at').eq('project_id', feedbackId).limit(500),
  ]);
  const times = [
    ...((responses.data ?? []) as Row[]).map((row) => text(row.updated_at)),
    ...((reactions.data ?? []) as Row[]).map((row) => text(row.created_at)),
  ]
    .filter(Boolean)
    .sort()
    .reverse()
    .slice(0, 99);
  return {
    id: feedbackId,
    trackCount: tracks.count ?? 0,
    listened: new Set(((plays.data ?? []) as Row[]).map((row) => text(row.listener_key))).size,
    times,
  };
}

async function loadRecords(admin: Db, workspaceId: string, ids: string[]): Promise<NextRecord[] | null> {
  if (ids.length === 0) return [];
  const [records, songs, sessions] = await Promise.all([
    admin
      .from(RECORDS_TABLE)
      .select('id,artist_id,title,kind,idea,status,type,stage,details,linked_project_id,release_id,cover_path,cover_color,created_at')
      .eq('workspace_id', workspaceId)
      .in('id', ids),
    admin
      .from(RECORD_SONGS_TABLE)
      .select('id,record_id,title,stage,position,created_at')
      .eq('workspace_id', workspaceId)
      .in('record_id', ids)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true }),
    admin
      .from(RECORD_SESSIONS_TABLE)
      .select('id,record_id,session_date,date_hint,status,note')
      .eq('workspace_id', workspaceId)
      .in('record_id', ids),
  ]);
  if (records.error || songs.error || sessions.error) return null;

  const sessionRows = (sessions.data ?? []) as Row[];
  const sessionIds = sessionRows.map((row) => text(row.id));
  const [people, links] = sessionIds.length
    ? await Promise.all([
        admin
          .from(RECORD_SESSION_PEOPLE_TABLE)
          .select('session_id,person_id,name,role,created_at')
          .in('session_id', sessionIds)
          .order('created_at', { ascending: true }),
        admin.from(RECORD_SESSION_SONGS_TABLE).select('session_id,song_id').in('session_id', sessionIds),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];
  if (people.error || links.error) return null;

  const peopleBySession = new Map<string, RecordSession['people']>();
  for (const row of (people.data ?? []) as Row[]) {
    const list = peopleBySession.get(text(row.session_id)) ?? [];
    list.push({ personId: row.person_id ? text(row.person_id) : null, name: text(row.name), role: text(row.role) });
    peopleBySession.set(text(row.session_id), list);
  }
  const songsBySession = new Map<string, string[]>();
  for (const row of (links.data ?? []) as Row[]) {
    const list = songsBySession.get(text(row.session_id)) ?? [];
    list.push(text(row.song_id));
    songsBySession.set(text(row.session_id), list);
  }

  const coverUrls = new Map<string, string>();
  await Promise.all(
    ((records.data ?? []) as Row[])
      .filter((row) => row.cover_path)
      .map(async (row) => {
        const url = await signPhotoPath(admin, row.cover_path);
        if (url) coverUrls.set(text(row.id), url);
      })
  );

  const songFiles = await newestFiles(
    admin,
    ((songs.data ?? []) as Row[]).map((song) => text(song.id))
  );

  const today = lagosToday();
  const byId = new Map(
    ((records.data ?? []) as Row[]).map((row) => {
      const id = text(row.id);
      const recordSongs: RecordSong[] = ((songs.data ?? []) as Row[])
        .filter((song) => text(song.record_id) === id)
        .map((song) => ({
          id: text(song.id),
          title: text(song.title),
          stage: text(song.stage) as SongStage,
          position: Number(song.position) || 0,
          file: songFiles.get(text(song.id)) ?? null,
        }));
      const recordSessions: RecordSession[] = sessionRows
        .filter((s) => text(s.record_id) === id)
        .map((s) => ({
          id: text(s.id),
          date: s.session_date ? text(s.session_date) : null,
          dateHint: text(s.date_hint),
          status: text(s.status) as SessionStatus,
          note: text(s.note),
          people: peopleBySession.get(text(s.id)) ?? [],
          songIds: songsBySession.get(text(s.id)) ?? [],
        }));
      const projectType: ProjectType = isProjectType(row.type) ? row.type : 'song';
      const record: NextRecord = {
        id,
        artistId: text(row.artist_id),
        title: text(row.title),
        kind: (row.kind ? text(row.kind) : null) as RecordKind | null,
        idea: text(row.idea),
        status: text(row.status) as RecordStatus,
        type: projectType,
        stage: projectType !== 'idea' && row.stage && isStageForType(projectType, text(row.stage)) ? (text(row.stage) as ProjectStage) : null,
        details: readProjectDetails(projectType, row.details),
        linkedProjectId: row.linked_project_id ? text(row.linked_project_id) : null,
        releaseId: row.release_id ? text(row.release_id) : null,
        coverColor: row.cover_color ? text(row.cover_color) : null,
        coverUrl: coverUrls.get(id) ?? null,
        createdAt: text(row.created_at),
        songs: recordSongs,
        sessions: orderSessions(recordSessions, today),
      };
      return [id, record] as const;
    })
  );
  return ids.map((id) => byId.get(id)).filter((record): record is NextRecord => Boolean(record));
}

/** The record's artist, for the scope check, without loading the rest. */
export async function findRecordArtist(
  admin: Db,
  workspaceId: string,
  recordId: string
): Promise<string | null> {
  const { data } = await admin
    .from(RECORDS_TABLE)
    .select('artist_id')
    .eq('id', recordId)
    .eq('workspace_id', workspaceId)
    .maybeSingle();
  return data ? text((data as Row).artist_id) : null;
}

export async function updateRecord(
  admin: Db,
  workspaceId: string,
  recordId: string,
  patch: RecordPatch,
  /** Who made the change: a show's new prep steps are theirs (#1623). */
  userId: string | null = null
): Promise<RecordsResult<NextRecord>> {
  // Turning an idea into another type (#1389): only from an idea, conditional
  // on the stored type so two taps cannot both land. Tasks, files, chat and
  // songs hang off the same row, so nothing moves.
  if (patch.type) {
    // parseRecordPatch refuses a type change together with a step or details.
    const { type, stage: _stage, details: _details, ...rest } = patch;
    const turned = await admin
      .from(RECORDS_TABLE)
      .update({ ...rest, ...startingTypeAndStage(type), status: 'making', updated_at: new Date().toISOString() })
      .eq('id', recordId)
      .eq('workspace_id', workspaceId)
      .eq('type', 'idea')
      .select('id');
    if (turned.error) return fail(500, 'Could not save the project.');
    if (!turned.data || turned.data.length === 0) return fail(409, 'Only an idea can turn into something else.');
    // An idea started with the song checklist. Turned into a video or a deal,
    // its unticked song checklist tasks close; anything the team wrote stays.
    if (type !== 'song') {
      const closed = await admin
        .from('tasks')
        .update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('record_id', recordId)
        .eq('workspace_id', workspaceId)
        .eq('metadata->checklist->>list', 'song')
        .not('status', 'in', '(done,cancelled)');
      if (closed.error) console.error('[next-records] closing the song checklist of a turned idea failed:', closed.error.message);
    }
    return readRecord(admin, workspaceId, recordId);
  }
  // The project's step and its type's own fields (#1389): both depend on the
  // stored type, so they are checked against it here, never trusted as sent.
  const { stage, details, ...columns } = patch;
  const fields: Row = { ...columns };
  let showDetails: Record<string, unknown> | null = null;
  if (stage !== undefined || details !== undefined) {
    const current = await admin
      .from(RECORDS_TABLE)
      .select('type,details')
      .eq('id', recordId)
      .eq('workspace_id', workspaceId)
      .maybeSingle();
    if (current.error) return fail(500, 'Could not save the project.');
    if (!current.data) return fail(404, 'Record not found.');
    const row = current.data as Row;
    const type: ProjectType = isProjectType(row.type) ? row.type : 'song';
    if (stage !== undefined) {
      if (!isStageForType(type, stage)) return fail(400, 'That step does not fit this project.');
      fields.stage = stage;
    }
    if (details !== undefined) {
      const parsed = parseProjectDetails(type, details);
      if (!parsed.ok) return fail(400, parsed.error);
      const merged = mergeProjectDetails(readProjectDetails(type, row.details), parsed.details);
      // The split check again on the merged result: a change can send one number only.
      if (typeof merged.split_signed === 'number' && typeof merged.split_total === 'number' && merged.split_signed > merged.split_total) {
        return fail(400, 'More people cannot sign than are on the split.');
      }
      fields.details = merged;
      if (type === 'show' && changesPlan(parsed.details)) showDetails = merged;
    }
  }
  // A project that became a rollout stays planned: a status change never
  // reopens it (2026-11-04, review of #1076). Idea, Making and Dropped can move.
  let query = admin.from(RECORDS_TABLE).update(fields).eq('id', recordId).eq('workspace_id', workspaceId);
  if (patch.status) query = query.neq('status', 'planned');
  const { data, error } = await query.select('id');
  if (error) return fail(500, 'Could not save the record.');
  if (patch.status && (!data || data.length === 0)) return fail(409, 'This project already has its drop.');
  // A dropped project's open tasks close with it (2026-11-04, #1074), so they
  // leave everyone's lists and the WhatsApp chase. Done ones stay as history.
  if (patch.status === 'dropped') {
    const closed = await admin
      .from('tasks')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('record_id', recordId)
      .eq('workspace_id', workspaceId)
      .not('status', 'in', '(done,cancelled)');
    if (closed.error) console.error('[next-records] closing the tasks of a dropped project failed:', closed.error.message);
  }
  // A show's day or facts changed: its prep plan follows (#1623). Best effort,
  // the details are saved either way and the next save tries again.
  if (showDetails && userId) await syncShowPlan(admin, { workspaceId, recordId, userId, details: showDetails });
  return readRecord(admin, workspaceId, recordId);
}

/**
 * The cover: a picture (a path under record/<id>/cover/, already checked by
 * the route), a picked colour, or both cleared back to the artist's colour.
 * A replaced picture is removed from storage, best effort.
 */
export async function updateRecordCover(
  admin: Db,
  workspaceId: string,
  recordId: string,
  patch: Partial<{ coverPath: string | null; coverColor: string | null }>
): Promise<RecordsResult<NextRecord>> {
  const fields: Row = {};
  if (patch.coverPath !== undefined) fields.cover_path = patch.coverPath;
  if (patch.coverColor !== undefined) fields.cover_color = patch.coverColor;
  if (Object.keys(fields).length === 0) return fail(400, 'Nothing to change.');
  const { data: before } = await admin
    .from(RECORDS_TABLE)
    .select('cover_path')
    .eq('id', recordId)
    .eq('workspace_id', workspaceId)
    .maybeSingle();
  const { error } = await admin.from(RECORDS_TABLE).update(fields).eq('id', recordId).eq('workspace_id', workspaceId);
  if (error) return fail(500, 'Could not save the cover.');
  const previous = (before as Row | null)?.cover_path;
  if (patch.coverPath !== undefined && previous && previous !== patch.coverPath) await removePhotoObject(admin, previous);
  return readRecord(admin, workspaceId, recordId);
}

export async function addSong(
  admin: Db,
  workspaceId: string,
  recordId: string,
  song: { title: string; stage: SongStage }
): Promise<RecordsResult<NextRecord>> {
  const last = await admin
    .from(RECORD_SONGS_TABLE)
    .select('position')
    .eq('record_id', recordId)
    .eq('workspace_id', workspaceId)
    .order('position', { ascending: false })
    .limit(1);
  const position = last.data?.[0] ? Number((last.data[0] as Row).position) + 1 : 0;
  const { error } = await admin
    .from(RECORD_SONGS_TABLE)
    .insert({ workspace_id: workspaceId, record_id: recordId, title: song.title, stage: song.stage, position });
  if (error) return fail(500, 'Could not add the song.');
  if (songStartsMaking(song.stage)) await startMakingIfIdea(admin, workspaceId, recordId);
  return readRecord(admin, workspaceId, recordId);
}

export async function updateSong(
  admin: Db,
  workspaceId: string,
  recordId: string,
  songId: string,
  patch: Partial<{ title: string; stage: SongStage }>
): Promise<RecordsResult<NextRecord>> {
  const { data, error } = await admin
    .from(RECORD_SONGS_TABLE)
    .update(patch)
    .eq('id', songId)
    .eq('record_id', recordId)
    .eq('workspace_id', workspaceId)
    .select('id');
  if (error) return fail(500, 'Could not save the song.');
  if (!data || data.length === 0) return fail(404, 'Song not found.');
  if (patch.stage && songStartsMaking(patch.stage)) await startMakingIfIdea(admin, workspaceId, recordId);
  return readRecord(admin, workspaceId, recordId);
}

export async function deleteSong(
  admin: Db,
  workspaceId: string,
  recordId: string,
  songId: string
): Promise<RecordsResult<NextRecord>> {
  const { error } = await admin
    .from(RECORD_SONGS_TABLE)
    .delete()
    .eq('id', songId)
    .eq('record_id', recordId)
    .eq('workspace_id', workspaceId);
  if (error) return fail(500, 'Could not remove the song.');
  return readRecord(admin, workspaceId, recordId);
}

/**
 * Links each typed person to a team contact. An id must already be one of this
 * team's contacts or it is dropped to a plain name. A name with no id goes
 * through Relationships' own find-or-add, so "Tolu, Producer" typed twice lands
 * on the same contact, and the dedupe rules live in one place. When contacts
 * are not available (flag off, or a teammate scoped to one artist) names stay
 * names.
 */
async function linkPeople(
  admin: Db,
  ctx: { workspaceId: string; userId: string; canUseContacts: boolean },
  people: SessionInput['people']
): Promise<SessionInput['people']> {
  if (!ctx.canUseContacts || people.length === 0) return people.map((p) => ({ ...p, personId: null }));
  const claimedIds = people.map((p) => p.personId).filter((id): id is string => Boolean(id));
  const known = new Set<string>();
  if (claimedIds.length) {
    const { data } = await admin
      .from(TEAM_RELATIONSHIPS_TABLE)
      .select('person_id')
      .eq('workspace_id', ctx.workspaceId)
      .in('person_id', claimedIds);
    for (const row of (data ?? []) as Row[]) known.add(text(row.person_id));
  }
  const linked: SessionInput['people'] = [];
  for (const person of people) {
    if (person.personId && known.has(person.personId)) {
      linked.push(person);
      continue;
    }
    const seeded = await seedRelationship(admin, {
      workspaceId: ctx.workspaceId,
      actorUserId: ctx.userId,
      data: {
        label: person.name,
        role: person.role,
        email: null,
        phone: null,
        tags: [],
        notes: '',
        rateNote: null,
        lastContactAt: null,
      },
      source: 'manual',
    });
    linked.push({ ...person, personId: seeded.ok ? seeded.personId : null });
  }
  return linked;
}

/** Create (sessionId null) or replace a whole session: its day, people and songs. */
export async function saveSession(
  admin: Db,
  ctx: { workspaceId: string; userId: string; canUseContacts: boolean },
  recordId: string,
  sessionId: string | null,
  input: SessionInput
): Promise<RecordsResult<NextRecord>> {
  const { workspaceId } = ctx;

  if (input.songIds.length) {
    const { data } = await admin
      .from(RECORD_SONGS_TABLE)
      .select('id')
      .eq('record_id', recordId)
      .eq('workspace_id', workspaceId)
      .in('id', input.songIds);
    if ((data ?? []).length !== input.songIds.length) return fail(400, 'One of those songs is not on this record.');
  }

  const fields = {
    session_date: input.date,
    date_hint: input.dateHint,
    status: input.status,
    note: input.note,
  };
  let id = sessionId;
  if (id) {
    const { data, error } = await admin
      .from(RECORD_SESSIONS_TABLE)
      .update(fields)
      .eq('id', id)
      .eq('record_id', recordId)
      .eq('workspace_id', workspaceId)
      .select('id');
    if (error) return fail(500, 'Could not save the session.');
    if (!data || data.length === 0) return fail(404, 'Session not found.');
  } else {
    const { data, error } = await admin
      .from(RECORD_SESSIONS_TABLE)
      .insert({ ...fields, workspace_id: workspaceId, record_id: recordId })
      .select('id')
      .single();
    if (error || !data) return fail(500, 'Could not add the session.');
    id = text((data as Row).id);
  }

  const people = await linkPeople(admin, ctx, input.people);
  const cleared = await Promise.all([
    admin.from(RECORD_SESSION_PEOPLE_TABLE).delete().eq('session_id', id).eq('workspace_id', workspaceId),
    admin.from(RECORD_SESSION_SONGS_TABLE).delete().eq('session_id', id).eq('workspace_id', workspaceId),
  ]);
  if (cleared.some((result) => result.error)) return fail(500, 'Could not save the session.');

  const writes = [];
  if (people.length) {
    writes.push(
      admin.from(RECORD_SESSION_PEOPLE_TABLE).insert(
        people.map((person) => ({
          workspace_id: workspaceId,
          session_id: id,
          person_id: person.personId,
          name: person.name,
          role: person.role,
        }))
      )
    );
  }
  if (input.songIds.length) {
    writes.push(
      admin
        .from(RECORD_SESSION_SONGS_TABLE)
        .insert(input.songIds.map((songId) => ({ workspace_id: workspaceId, session_id: id, song_id: songId })))
    );
  }
  const written = await Promise.all(writes);
  if (written.some((result) => result.error)) return fail(500, 'Could not save everyone in the session.');

  // A session saved is the making started (2026-11-04).
  await startMakingIfIdea(admin, workspaceId, recordId);
  return readRecord(admin, workspaceId, recordId);
}

export async function deleteSession(
  admin: Db,
  workspaceId: string,
  recordId: string,
  sessionId: string
): Promise<RecordsResult<NextRecord>> {
  const { error } = await admin
    .from(RECORD_SESSIONS_TABLE)
    .delete()
    .eq('id', sessionId)
    .eq('record_id', recordId)
    .eq('workspace_id', workspaceId);
  if (error) return fail(500, 'Could not remove the session.');
  return readRecord(admin, workspaceId, recordId);
}

// ── For UrgAns's add_to_record (step 2, lib/chappi/tool-families/records.ts) ──

export type RecordInScope = { id: string; title: string; artistId: string; artistName: string; workspaceId: string };

/**
 * Every project still open (Idea or Making) across the caller's teams, newest
 * first. A teammate scoped to one artist sees only that artist's records, as
 * on the routes. Null when the read fails.
 */
export async function listRecordsInMaking(
  admin: Db,
  scope: {
    workspaceIds: string[];
    artistScopeByWorkspaceId: Record<string, string>;
    /** Records are artist-wide: a member limited to chosen rollouts (#853)
     * sees none in that workspace. */
    releaseScopeByWorkspaceId: Record<string, readonly string[]>;
  }
): Promise<RecordInScope[] | null> {
  if (scope.workspaceIds.length === 0) return [];
  const { data, error } = await admin
    .from(RECORDS_TABLE)
    .select('id,title,artist_id,workspace_id')
    .in('workspace_id', scope.workspaceIds)
    .in('status', [...OPEN_RECORD_STATUSES])
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return null;
  const rows = ((data ?? []) as Row[]).filter((row) => {
    if (scope.releaseScopeByWorkspaceId[text(row.workspace_id)]) return false;
    const scoped = scope.artistScopeByWorkspaceId[text(row.workspace_id)];
    return !scoped || scoped === text(row.artist_id);
  });
  const artistIds = [...new Set(rows.map((row) => text(row.artist_id)))];
  const names = new Map<string, string>();
  if (artistIds.length) {
    const artists = await admin
      .from('artists')
      .select('id,name')
      .in('workspace_id', scope.workspaceIds)
      .in('id', artistIds);
    for (const row of (artists.data ?? []) as Row[]) names.set(text(row.id), text(row.name));
  }
  return rows.map((row) => ({
    id: text(row.id),
    title: text(row.title),
    artistId: text(row.artist_id),
    artistName: names.get(text(row.artist_id)) ?? '',
    workspaceId: text(row.workspace_id),
  }));
}

/** Guests are read-only, and so is anyone with no live membership, as on the routes. */
export async function isReadOnlyOnTeam(admin: Db, workspaceId: string, userId: string): Promise<boolean> {
  const { data } = await admin
    .from(WORKSPACE_MEMBERS_TABLE)
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .neq('status', 'removed')
    .limit(1);
  const role = (data as Row[] | null)?.[0]?.role;
  return !role || role === 'guest';
}

// ---------------------------------------------------------------- Home asks
// Step 3 (2026-10-27): what Home's One Thing asks about the next record. The
// rules are pure in lib/home/record-ask.ts; this only reads. Never fails Home:
// any read error means no ask.

const ARTISTS_TABLE = 'artists';

export async function loadHomeRecordAsk(
  admin: Db,
  input: { workspaceId: string; scopeArtistId: string | null; releases: readonly AskRelease[]; now: Date }
): Promise<RecordAsk | null> {
  try {
    const { workspaceId, scopeArtistId, now } = input;
    const today = lagosToday(now);

    // Open projects, Idea or Making: an artist with an idea already has a next
    // one, so "What's next?" is not asked; a session can only be on an open one.
    let making = admin
      .from(RECORDS_TABLE)
      .select('id,title,artist_id')
      .eq('workspace_id', workspaceId)
      .in('status', [...OPEN_RECORD_STATUSES]);
    if (scopeArtistId) making = making.eq('artist_id', scopeArtistId);
    const { data: recordRows, error: recordError } = await making;
    if (recordError) return null;
    const records = (recordRows ?? []) as Row[];

    let sessionCheck: SessionCheckAsk | null = null;
    if (records.length) {
      const { data: sessionRows, error: sessionError } = await admin
        .from(RECORD_SESSIONS_TABLE)
        .select('id,record_id,session_date,status')
        .eq('workspace_id', workspaceId)
        .eq('status', 'planned')
        .lt('session_date', today)
        .in('record_id', records.map((row) => text(row.id)));
      if (sessionError) return null;
      const due = pickSessionToCheck(
        ((sessionRows ?? []) as Row[]).map((row) => ({
          id: text(row.id),
          recordId: text(row.record_id),
          date: text(row.session_date).slice(0, 10) || null,
          status: text(row.status) as SessionStatus,
        })),
        today
      );
      if (due) {
        const record = await readRecord(admin, workspaceId, due.recordId);
        const session = record.ok ? record.value.sessions.find((s) => s.id === due.id) : undefined;
        const { data: artist } = record.ok
          ? await admin
              .from(ARTISTS_TABLE)
              .select('name')
              .eq('id', record.value.artistId)
              .eq('workspace_id', workspaceId)
              .maybeSingle()
          : { data: null };
        if (record.ok && session) {
          sessionCheck = {
            kind: 'session_check',
            recordId: record.value.id,
            recordTitle: record.value.title,
            artistId: record.value.artistId,
            artistName: text((artist as Row | null)?.name),
            session,
          };
        }
      }
    }
    if (sessionCheck) return sessionCheck;

    const { data: snoozeRows, error: snoozeError } = await admin
      .from(ARTISTS_TABLE)
      .select('id,next_record_snooze_until')
      .eq('workspace_id', workspaceId)
      .gt('next_record_snooze_until', now.toISOString());
    if (snoozeError) return null;
    const snoozedUntil = new Map(
      ((snoozeRows ?? []) as Row[]).map((row) => [text(row.id), text(row.next_record_snooze_until)] as const)
    );
    const whatsNext = pickWhatsNext(
      {
        releases: input.releases,
        artistsMaking: new Set(records.map((row) => text(row.artist_id))),
        snoozedUntil,
        scopeArtistId,
      },
      now
    );
    return pickRecordAsk({ whatsNext, sessionCheck });
  } catch {
    return null;
  }
}

/** "Nothing yet, ask me in 2 weeks": the artist must already be the team's (the gate checked). */
export async function snoozeRecordAsk(
  admin: Db,
  workspaceId: string,
  artistId: string,
  until: string
): Promise<RecordsResult<{ snoozedUntil: string }>> {
  const { error } = await admin
    .from(ARTISTS_TABLE)
    .update({ next_record_snooze_until: until })
    .eq('id', artistId)
    .eq('workspace_id', workspaceId);
  if (error) return fail(500, 'Could not save that.');
  return { ok: true, value: { snoozedUntil: until } };
}
