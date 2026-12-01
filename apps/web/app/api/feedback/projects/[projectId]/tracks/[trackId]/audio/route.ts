import { NextRequest, NextResponse } from 'next/server';
import { projectGate } from '../../../../../_shared';
import { VERSION_COLUMNS, signedAudioUrl, toVersionRow } from '@/lib/feedback/server';

/**
 * The team's own playback of a track: the current version, or `?version=N`.
 * Answers with the signed link as JSON (the page sets it on its <audio>), so
 * the team's sign-in header can be sent, which a plain <audio src> cannot do.
 */
export async function GET(request: NextRequest, context: { params: Promise<{ projectId: string; trackId: string }> }) {
  const { projectId, trackId } = await context.params;
  const gate = await projectGate(request, projectId, false);
  if ('error' in gate) return gate.error;
  const track = await gate.admin.from('feedback_tracks').select('id').eq('id', trackId).eq('project_id', projectId).maybeSingle();
  if (!track.data) return NextResponse.json({ error: 'Track not found.' }, { status: 404 });
  const wanted = Number(request.nextUrl.searchParams.get('version'));
  let query = gate.admin.from('feedback_versions').select(VERSION_COLUMNS).eq('track_id', trackId);
  query = Number.isInteger(wanted) && wanted > 0 ? query.eq('version_number', wanted) : query.order('version_number', { ascending: false }).limit(1);
  const { data } = await query.maybeSingle();
  if (!data) return NextResponse.json({ error: 'No audio yet.' }, { status: 404 });
  const url = await signedAudioUrl(gate.admin, toVersionRow(data).audioPath);
  if (!url) return NextResponse.json({ error: 'Could not play that.' }, { status: 502 });
  return NextResponse.json({ url }, { headers: { 'Cache-Control': 'no-store' } });
}
