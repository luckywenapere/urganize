import { type TableInsert } from '@/lib/supabase/database';
import { NextRequest, NextResponse } from 'next/server';
import { listenGate } from '../../_shared';
import { parseComment, sanitizeChips } from '@/lib/feedback/rules';

/**
 * The listener's answer for a track: the one question, the tags and anything
 * written. Saved as they go (tapping a tag is saved at once, so someone who
 * leaves mid-song still counts) and marked sent when they press Send. One
 * answer per listener per track: sending again updates it.
 */
export async function POST(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'JSON body is required.' }, { status: 400 });
  const gate = await listenGate(token, body.clientId, body.trackId);
  if ('error' in gate) return gate.error;
  const { admin, link, listenerKey, track, version } = gate;

  const row: TableInsert<'feedback_responses'> = {
    project_id: link.project.id,
    track_id: track.id,
    version_id: version.id,
    invite_id: link.invite?.id ?? null,
    listener_key: listenerKey,
  };
  if ('wouldReplay' in body) row.would_replay = typeof body.wouldReplay === 'boolean' ? body.wouldReplay : null;
  if ('chips' in body) row.chips = sanitizeChips(link.audience, body.chips);
  if ('comment' in body) row.comment = parseComment(body.comment);
  if (body.send === true) row.sent_at = new Date().toISOString();

  const { error } = await admin.from('feedback_responses').upsert(row, { onConflict: 'track_id,listener_key' });
  if (error) return NextResponse.json({ error: 'That did not save. Try again.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
