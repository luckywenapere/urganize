import { NextRequest, NextResponse } from 'next/server';
import { toTeamRequestView } from '@/lib/creative-portal';
import { CREATIVE_REQUESTS_TABLE, noticeToCreative } from '@/lib/creative-portal-server';
import { TEAM_SELECT, flagOffResponse, isCreativeJobsEnabled, loadTeamRequest, requireTeamUser } from '../../_shared';

// DELETE /api/creatives/requests/<id> — take a job down. Only before money has
// moved: while it is open, or picked with no checkout opened. A picked creative
// is told.

export const dynamic = 'force-dynamic';

export async function DELETE(request: NextRequest, context: { params: Promise<{ requestId: string }> }) {
  if (!isCreativeJobsEnabled()) return flagOffResponse();
  const auth = await requireTeamUser(request);
  if ('error' in auth && auth.error) return auth.error;
  const { user, adminClient } = auth;
  const { requestId } = await context.params;

  const loaded = await loadTeamRequest(adminClient, user, requestId, true);
  if ('error' in loaded) return loaded.error;
  const row = loaded.row;
  if (row.checkout_started_at && row.status === 'picked') {
    return NextResponse.json({ error: 'A payment was started. Wait for it to finish.' }, { status: 409 });
  }

  const { data, error } = await adminClient
    .from(CREATIVE_REQUESTS_TABLE)
    .update({ status: 'cancelled', cancelled_at: new Date().toISOString(), pay_by: null })
    .eq('id', requestId)
    .in('status', ['open', 'picked'])
    .is('checkout_started_at', null)
    .select(TEAM_SELECT)
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'Could not take it down.' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'This job can no longer be taken down.' }, { status: 409 });

  if (row.status === 'picked') {
    await noticeToCreative(adminClient, row, {
      title: 'A job was taken down',
      body: `The team took down a job you picked for ${String(row.release_title || 'their rollout')}. Nothing is owed either way.`,
      trigger: 'creative_job_cancelled',
      dedupe: requestId,
    });
  }
  return NextResponse.json({ request: toTeamRequestView(data as Record<string, unknown>) });
}
