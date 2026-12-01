import { NextRequest, NextResponse } from 'next/server';
import { bad, projectGate, readJson } from '../../../../_shared';
import { parseClock, parseMusicKey, parseOptionalInt, parseTitle } from '@/lib/feedback/rules';

type Params = { params: Promise<{ projectId: string; trackId: string }> };

/** Rename a track, or set its BPM, key and where the hook starts (DJs see these). */
export async function PATCH(request: NextRequest, context: Params) {
  const { projectId, trackId } = await context.params;
  const gate = await projectGate(request, projectId, true);
  if ('error' in gate) return gate.error;
  const body = await readJson(request);
  if (!body) return bad('JSON body is required.');

  const update: Record<string, unknown> = {};
  if ('title' in body) {
    const title = parseTitle(body.title);
    if (!title) return bad('Give the track a name.');
    update.title = title;
  }
  const bpm = parseOptionalInt(body.bpm, 40, 250);
  if (bpm === 'invalid') return bad('BPM is a number from 40 to 250.');
  if (bpm !== undefined) update.bpm = bpm;
  const key = parseMusicKey(body.musicKey);
  if (key === 'invalid') return bad('Keep the key short, like F min.');
  if (key !== undefined) update.music_key = key;
  const hook = parseClock(body.hook);
  if (hook === 'invalid') return bad('Write the hook time like 0:48.');
  if (hook !== undefined) update.hook_seconds = hook;
  if (typeof body.position === 'number' && Number.isFinite(body.position)) update.position = Math.max(0, Math.round(body.position));
  if (Object.keys(update).length === 0) return bad('Nothing to change.');

  const { data, error } = await gate.admin
    .from('feedback_tracks')
    .update(update)
    .eq('id', trackId)
    .eq('project_id', projectId)
    .is('deleted_at', null)
    .select('id');
  if (error) return NextResponse.json({ error: 'Could not save that.' }, { status: 500 });
  if (!data?.length) return NextResponse.json({ error: 'Track not found.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}

/** Take a track out of the project. Its links stop playing it at once. */
export async function DELETE(request: NextRequest, context: Params) {
  const { projectId, trackId } = await context.params;
  const gate = await projectGate(request, projectId, true);
  if ('error' in gate) return gate.error;
  const { error } = await gate.admin
    .from('feedback_tracks')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', trackId)
    .eq('project_id', projectId);
  if (error) return NextResponse.json({ error: 'Could not remove the track.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
