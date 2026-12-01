import { NextRequest, NextResponse } from 'next/server';
import { projectGate } from '../../../../_shared';
import { signedAudioUrl } from '@/lib/feedback/server';

/** A listener's voice note, for the team to play back. */
export async function GET(request: NextRequest, context: { params: Promise<{ projectId: string; responseId: string }> }) {
  const { projectId, responseId } = await context.params;
  const gate = await projectGate(request, projectId, false);
  if ('error' in gate) return gate.error;
  const { data } = await gate.admin
    .from('feedback_responses')
    .select('voice_path')
    .eq('id', responseId)
    .eq('project_id', projectId)
    .maybeSingle();
  const path = (data as { voice_path?: string | null } | null)?.voice_path;
  if (!path) return NextResponse.json({ error: 'No voice note.' }, { status: 404 });
  const url = await signedAudioUrl(gate.admin, path);
  if (!url) return NextResponse.json({ error: 'Could not play that.' }, { status: 502 });
  return NextResponse.json({ url }, { headers: { 'Cache-Control': 'no-store' } });
}
