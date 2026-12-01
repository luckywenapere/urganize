import { NextRequest, NextResponse } from 'next/server';
import { clampSeconds, listenGate } from '../../_shared';
import { MAX_REACTIONS_PER_LISTENER_TRACK, isReactionKind } from '@/lib/feedback/rules';

/** One tap: "this part", "lost me" or "again", pinned to the second it happened. */
export async function POST(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'JSON body is required.' }, { status: 400 });
  if (!isReactionKind(body.kind)) return NextResponse.json({ error: 'Unknown reaction.' }, { status: 400 });
  const gate = await listenGate(token, body.clientId, body.trackId);
  if ('error' in gate) return gate.error;
  const { admin, link, listenerKey, track, version } = gate;

  const count = await admin
    .from('feedback_reactions')
    .select('id', { count: 'exact', head: true })
    .eq('track_id', track.id)
    .eq('listener_key', listenerKey);
  if ((count.count ?? 0) >= MAX_REACTIONS_PER_LISTENER_TRACK) return NextResponse.json({ ok: true });

  const at = Math.min(clampSeconds(body.at), version.durationSeconds ?? 3600);
  const { error } = await admin.from('feedback_reactions').insert({
    project_id: link.project.id,
    track_id: track.id,
    version_id: version.id,
    invite_id: link.invite?.id ?? null,
    listener_key: listenerKey,
    kind: body.kind,
    at_seconds: at,
  });
  if (error) return NextResponse.json({ error: 'That did not save. Try again.' }, { status: 500 });
  return NextResponse.json({ ok: true, at });
}
