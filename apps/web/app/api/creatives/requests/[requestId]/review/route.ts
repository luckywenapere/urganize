import { NextRequest, NextResponse } from 'next/server';
import { CREATIVE_KIND_LABELS, isCreativeKind, parseChangesNote, toTeamRequestView } from '@/lib/creative-portal';
import { CREATIVE_REQUESTS_TABLE, noticeToCreative } from '@/lib/creative-portal-server';
import { TEAM_SELECT, flagOffResponse, isCreativeJobsEnabled, loadTeamRequest, requireTeamUser } from '../../../_shared';

// POST /api/creatives/requests/<id>/review  { action: 'approve' | 'changes', note? }
//
// The creative was paid when the team paid (founder call on #1507), so this
// moves no money. Approve closes the job. Changes sends it back to the creative
// with a note, as paid work still owed.

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, context: { params: Promise<{ requestId: string }> }) {
  if (!isCreativeJobsEnabled()) return flagOffResponse();
  const auth = await requireTeamUser(request);
  if ('error' in auth && auth.error) return auth.error;
  const { user, adminClient } = auth;
  const { requestId } = await context.params;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (body.action !== 'approve' && body.action !== 'changes') {
    return NextResponse.json({ error: 'Choose approve or ask for changes.' }, { status: 400 });
  }

  const loaded = await loadTeamRequest(adminClient, user, requestId, true);
  if ('error' in loaded) return loaded.error;
  const row = loaded.row;
  const kind = isCreativeKind(row.kind) ? CREATIVE_KIND_LABELS[row.kind] : 'the job';
  const rollout = String(row.release_title || 'their rollout');

  if (body.action === 'approve') {
    const { data, error } = await adminClient
      .from(CREATIVE_REQUESTS_TABLE)
      .update({ status: 'approved', approved_at: new Date().toISOString() })
      .eq('id', requestId)
      .eq('status', 'delivered')
      .select(TEAM_SELECT)
      .maybeSingle();
    if (error) return NextResponse.json({ error: 'Could not approve it.' }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'This job is not waiting for you.' }, { status: 409 });
    await noticeToCreative(adminClient, row, {
      title: 'Approved',
      body: `The team approved your ${kind.toLowerCase()} for ${rollout}. Good work.`,
      trigger: 'creative_job_approved',
      dedupe: requestId,
    });
    return NextResponse.json({ request: toTeamRequestView(data as Record<string, unknown>) });
  }

  const note = parseChangesNote(body.note);
  if (!note.ok) return NextResponse.json({ error: note.error }, { status: 400 });
  const { data, error } = await adminClient
    .from(CREATIVE_REQUESTS_TABLE)
    .update({ status: 'paid', changes_note: note.note })
    .eq('id', requestId)
    .eq('status', 'delivered')
    .select(TEAM_SELECT)
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'Could not send that.' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'This job is not waiting for you.' }, { status: 409 });
  await noticeToCreative(adminClient, row, {
    title: 'The team asked for changes',
    body: `The team wants changes to your ${kind.toLowerCase()} for ${rollout}.`,
    quote: note.note,
    trigger: 'creative_job_changes',
    dedupe: `${requestId}:${String(row.delivered_at)}`,
  });
  return NextResponse.json({ request: toTeamRequestView(data as Record<string, unknown>) });
}
