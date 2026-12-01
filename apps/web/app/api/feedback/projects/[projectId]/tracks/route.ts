import { NextRequest, NextResponse } from 'next/server';
import { bad, projectGate, readJson } from '../../../_shared';
import { isOwnPath } from '@/lib/feedback/server';
import { MAX_FEEDBACK_TRACKS, parseTitle, titleFromFileName, validateStoredAudio } from '@/lib/feedback/rules';

/**
 * Step 3 of an upload: record the file. With `track_id` it becomes that
 * track's next version (the links and the old feedback stay); without, it is a
 * new track at the end of the list.
 */
export async function POST(request: NextRequest, context: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await context.params;
  const gate = await projectGate(request, projectId, true);
  if ('error' in gate) return gate.error;
  const { admin, user } = gate;
  const body = await readJson(request);
  if (!body) return bad('JSON body is required.');

  const path = body.storage_path;
  if (!isOwnPath(projectId, path)) return bad('That file is not part of this project.');
  const mime = typeof body.mime_type === 'string' ? body.mime_type.trim().toLowerCase() : '';
  const size = Number(body.file_size);
  const check = validateStoredAudio({ type: mime, size });
  if (!check.ok) return bad(check.error);
  const fileName = (typeof body.file_name === 'string' ? body.file_name.trim() : '') || 'audio.mp3';
  const rawDuration = Number(body.duration_seconds);
  const duration = Number.isFinite(rawDuration) && rawDuration >= 1 ? Math.min(3600, Math.round(rawDuration)) : null;

  let trackId = typeof body.track_id === 'string' ? body.track_id : '';
  let versionNumber = 1;

  if (trackId) {
    const track = await admin
      .from('feedback_tracks')
      .select('id')
      .eq('id', trackId)
      .eq('project_id', projectId)
      .is('deleted_at', null)
      .maybeSingle();
    if (!track.data) return NextResponse.json({ error: 'Track not found.' }, { status: 404 });
    const last = await admin
      .from('feedback_versions')
      .select('version_number')
      .eq('track_id', trackId)
      .order('version_number', { ascending: false })
      .limit(1)
      .maybeSingle();
    versionNumber = ((last.data as { version_number?: number } | null)?.version_number ?? 0) + 1;
  } else {
    const existing = await admin
      .from('feedback_tracks')
      .select('position')
      .eq('project_id', projectId)
      .is('deleted_at', null)
      .order('position', { ascending: false });
    const rows = (existing.data || []) as Array<{ position: number }>;
    if (rows.length >= MAX_FEEDBACK_TRACKS) return bad(`A project holds up to ${MAX_FEEDBACK_TRACKS} tracks.`);
    const created = await admin
      .from('feedback_tracks')
      .insert({
        project_id: projectId,
        position: (rows[0]?.position ?? -1) + 1,
        title: parseTitle(body.title) ?? titleFromFileName(fileName),
      })
      .select('id')
      .single();
    if (created.error || !created.data) return NextResponse.json({ error: 'Could not add the track.' }, { status: 500 });
    trackId = (created.data as { id: string }).id;
  }

  const version = await admin
    .from('feedback_versions')
    .insert({
      track_id: trackId,
      version_number: versionNumber,
      audio_path: path,
      audio_mime: mime,
      audio_bytes: size,
      duration_seconds: duration,
      file_name: fileName.slice(0, 200),
      created_by: user.id,
    })
    .select('id')
    .single();
  if (version.error || !version.data) {
    if (versionNumber === 1) await admin.from('feedback_tracks').delete().eq('id', trackId);
    return NextResponse.json({ error: 'Could not save the song.' }, { status: 500 });
  }
  return NextResponse.json({ trackId, versionNumber }, { status: 201 });
}
