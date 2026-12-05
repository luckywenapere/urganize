import { NextRequest, NextResponse } from 'next/server';
import { bad, projectGate, readJson } from '../../_shared';
import {
  INVITE_COLUMNS,
  ensureProjectAccess,
  TRACK_COLUMNS,
  VERSION_COLUMNS,
  isOwnPath,
  latestVersions,
  signedCoverUrl,
  toInviteRow,
  toTrackRow,
  toVersionRow,
} from '@/lib/feedback/server';
import { computeTrackReport, isAccess, isAudience, parseTitle, type FeedbackReactionKind } from '@/lib/feedback/rules';

type Params = { params: Promise<{ projectId: string }> };

/**
 * One project for the team: its tracks (current version and a short count of
 * what came back), who it was sent to and whether they listened, and the group
 * link. Read access is enough; `canWrite` says whether to offer changes.
 */
export async function GET(request: NextRequest, context: Params) {
  const { projectId } = await context.params;
  const gate = await projectGate(request, projectId, false);
  if ('error' in gate) return gate.error;
  const { admin, project } = gate;
  const canWrite = !('error' in (await ensureProjectAccess(admin, projectId, gate.user, true)));

  const [artist, tracksResult, invitesResult, plays, reactions, responses] = await Promise.all([
    admin.from('artists').select('name').eq('id', project.artistId).maybeSingle(),
    admin
      .from('feedback_tracks')
      .select(TRACK_COLUMNS)
      .eq('project_id', projectId)
      .is('deleted_at', null)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true }),
    admin.from('feedback_invites').select(INVITE_COLUMNS).eq('project_id', projectId).order('created_at', { ascending: false }),
    admin.from('feedback_plays').select('track_id,invite_id,listener_key,furthest_seconds,finished').eq('project_id', projectId),
    admin.from('feedback_reactions').select('track_id,invite_id,listener_key,kind,at_seconds').eq('project_id', projectId),
    admin
      .from('feedback_responses')
      .select('track_id,invite_id,listener_key,would_replay,chips,sent_at')
      .eq('project_id', projectId),
  ]);

  const tracks = (tracksResult.data || []).map(toTrackRow);
  const versions = tracks.length
    ? ((await admin.from('feedback_versions').select(VERSION_COLUMNS).in('track_id', tracks.map((t) => t.id))).data || []).map(toVersionRow)
    : [];
  const latest = latestVersions(versions);
  const versionCount = new Map<string, number>();
  for (const version of versions) versionCount.set(version.trackId, (versionCount.get(version.trackId) ?? 0) + 1);

  type P = { track_id: string; invite_id: string | null; listener_key: string; furthest_seconds: number; finished: boolean };
  type R = { track_id: string; invite_id: string | null; listener_key: string; kind: FeedbackReactionKind; at_seconds: number };
  type A = { track_id: string; invite_id: string | null; listener_key: string; would_replay: boolean | null; chips: string[] | null; sent_at: string | null };
  const playRows = (plays.data || []) as P[];
  const reactionRows = (reactions.data || []) as R[];
  const responseRows = ((responses.data || []) as A[]).filter((row) => row.sent_at || row.would_replay !== null || (row.chips?.length ?? 0) > 0);

  const trackList = tracks.map((track) => {
    const version = latest.get(track.id) ?? null;
    const report = computeTrackReport({
      plays: playRows.filter((p) => p.track_id === track.id).map((p) => ({ listenerKey: p.listener_key, furthestSeconds: p.furthest_seconds, finished: p.finished })),
      reactions: reactionRows.filter((r) => r.track_id === track.id).map((r) => ({ listenerKey: r.listener_key, kind: r.kind, atSeconds: r.at_seconds })),
      responses: responseRows.filter((r) => r.track_id === track.id).map((r) => ({ listenerKey: r.listener_key, wouldReplay: r.would_replay, chips: r.chips ?? [] })),
      durationSeconds: version?.durationSeconds ?? null,
      steps: 2,
    });
    return {
      id: track.id,
      title: track.title,
      bpm: track.bpm,
      musicKey: track.musicKey,
      hookSeconds: track.hookSeconds,
      version: version
        ? { id: version.id, number: version.versionNumber, durationSeconds: version.durationSeconds, fileName: version.fileName, createdAt: version.createdAt }
        : null,
      versionCount: versionCount.get(track.id) ?? 0,
      listened: report.listened,
      answered: report.answered,
      wouldReplay: report.wouldReplay,
      fire: report.reactionTotals.fire,
    };
  });

  const invites = (invitesResult.data || []).map(toInviteRow).map((invite) => ({
    id: invite.id,
    token: invite.token,
    audience: invite.audience,
    name: invite.recipientName,
    createdAt: invite.createdAt,
    firstOpenedAt: invite.firstOpenedAt,
    revokedAt: invite.revokedAt,
    listened: playRows.some((p) => p.invite_id === invite.id),
    responded: responseRows.some((r) => r.invite_id === invite.id && r.sent_at),
  }));
  const groupListeners = new Set(playRows.filter((p) => !p.invite_id).map((p) => p.listener_key)).size;

  return NextResponse.json({
    canWrite,
    project: {
      id: project.id,
      title: project.title,
      artistId: project.artistId,
      artistName: (artist.data as { name?: string } | null)?.name ?? '',
      coverUrl: await signedCoverUrl(admin, project.coverPath),
      access: project.access,
      groupAudience: project.groupAudience,
      groupToken: canWrite ? project.groupToken : null,
      groupListeners,
      projectId: project.projectId,
    },
    tracks: trackList,
    invites: canWrite ? invites : invites.map((invite) => ({ ...invite, token: '' })),
  });
}

/** Rename, change who can listen, change the group link's audience, set the cover. */
export async function PATCH(request: NextRequest, context: Params) {
  const { projectId } = await context.params;
  const gate = await projectGate(request, projectId, true);
  if ('error' in gate) return gate.error;
  const body = await readJson(request);
  if (!body) return bad('JSON body is required.');

  const update: Record<string, unknown> = {};
  if ('title' in body) {
    const title = parseTitle(body.title);
    if (!title) return bad('Give the project a name.');
    update.title = title;
  }
  if ('access' in body) {
    if (!isAccess(body.access)) return bad('Pick who can listen.');
    update.access = body.access;
  }
  if ('groupAudience' in body) {
    if (!isAudience(body.groupAudience)) return bad('Pick who the group link is for.');
    update.group_audience = body.groupAudience;
  }
  if ('coverPath' in body) {
    if (body.coverPath === null) update.cover_path = null;
    else if (isOwnPath(projectId, body.coverPath)) update.cover_path = body.coverPath;
    else return bad('That cover is not part of this project.');
  }
  if (Object.keys(update).length === 0) return bad('Nothing to change.');

  const { error } = await gate.admin.from('project_feedback').update(update).eq('id', projectId);
  if (error) return NextResponse.json({ error: 'Could not save that.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}

/** Delete a project: every link stops at once. Kept in the table, out of sight. */
export async function DELETE(request: NextRequest, context: Params) {
  const { projectId } = await context.params;
  const gate = await projectGate(request, projectId, true);
  if ('error' in gate) return gate.error;
  const { error } = await gate.admin
    .from('project_feedback')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', projectId);
  if (error) return NextResponse.json({ error: 'Could not delete the project.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
