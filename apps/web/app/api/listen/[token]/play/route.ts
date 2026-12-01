import { NextRequest, NextResponse } from 'next/server';
import { clampSeconds, listenGate } from '../../_shared';
import { MAX_PLAYS_PER_LISTENER_TRACK } from '@/lib/feedback/rules';

/**
 * How far a listener got. The page sends this when they press play, every few
 * seconds while it plays, and as they leave. It only ever moves forward, so a
 * late or repeated message cannot shorten a play. This is what the artist's
 * "where people stopped" line is drawn from, and the listener never has to do
 * anything for it.
 */
export async function POST(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const text = await request.text().catch(() => '');
  let body: Record<string, unknown> | null = null;
  try {
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    body = null;
  }
  if (!body) return NextResponse.json({ error: 'JSON body is required.' }, { status: 400 });
  const gate = await listenGate(token, body.clientId, body.trackId);
  if ('error' in gate) return gate.error;
  const { admin, link, listenerKey, track, version } = gate;

  const duration = version.durationSeconds ?? 3600;
  const furthest = Math.min(clampSeconds(body.furthest), duration);
  const heard = clampSeconds(body.heard, 36000);
  const finished = body.finished === true || (version.durationSeconds !== null && furthest >= version.durationSeconds - 2);
  const playId = typeof body.playId === 'string' && /^[0-9a-f-]{36}$/i.test(body.playId) ? body.playId : null;

  if (playId) {
    const existing = await admin
      .from('feedback_plays')
      .select('id,furthest_seconds,heard_seconds,finished')
      .eq('id', playId)
      .eq('track_id', track.id)
      .eq('listener_key', listenerKey)
      .maybeSingle();
    const row = existing.data as { furthest_seconds: number; heard_seconds: number; finished: boolean } | null;
    if (row) {
      await admin
        .from('feedback_plays')
        .update({
          furthest_seconds: Math.max(row.furthest_seconds, furthest),
          heard_seconds: Math.max(row.heard_seconds, heard),
          finished: row.finished || finished,
        })
        .eq('id', playId);
      return NextResponse.json({ playId });
    }
  }

  const count = await admin
    .from('feedback_plays')
    .select('id', { count: 'exact', head: true })
    .eq('track_id', track.id)
    .eq('listener_key', listenerKey);
  if ((count.count ?? 0) >= MAX_PLAYS_PER_LISTENER_TRACK) return NextResponse.json({ playId: null });

  const { data } = await admin
    .from('feedback_plays')
    .insert({
      project_id: link.project.id,
      track_id: track.id,
      version_id: version.id,
      invite_id: link.invite?.id ?? null,
      listener_key: listenerKey,
      furthest_seconds: furthest,
      heard_seconds: heard,
      finished,
    })
    .select('id')
    .single();
  return NextResponse.json({ playId: (data as { id?: string } | null)?.id ?? null });
}
