import { NextRequest, NextResponse } from 'next/server';
import { toTeamRequestView } from '@/lib/creative-portal';
import { CREATIVE_REQUESTS_TABLE, noticeToCreative } from '@/lib/creative-portal-server';
import { TEAM_SELECT, flagOffResponse, isCreativeJobsEnabled, loadTeamRequest, requireTeamUser } from '../../../_shared';

// POST /api/creatives/requests/<id>/release — "Let someone else": the team puts
// a picked job back on the list before paying. Not once a checkout is open.

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, context: { params: Promise<{ requestId: string }> }) {
  if (!isCreativeJobsEnabled()) return flagOffResponse();
  const auth = await requireTeamUser(request);
  if ('error' in auth && auth.error) return auth.error;
  const { user, adminClient } = auth;
  const { requestId } = await context.params;

  const loaded = await loadTeamRequest(adminClient, user, requestId, true);
  if ('error' in loaded) return loaded.error;
  const row = loaded.row;

  const { data, error } = await adminClient
    .from(CREATIVE_REQUESTS_TABLE)
    .update({
      status: 'open',
      creative_user_id: null,
      creative_name: '',
      picked_at: null,
      pay_by: null,
      paystack_reference: null,
      authorization_url: null,
    })
    .eq('id', requestId)
    .eq('status', 'picked')
    .is('checkout_started_at', null)
    .select(TEAM_SELECT)
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'Could not do that. Try again.' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'This job is not waiting for payment.' }, { status: 409 });

  await noticeToCreative(adminClient, row, {
    title: 'The team chose someone else',
    body: `The team put the job for ${String(row.release_title || 'their rollout')} back on the list. Nothing is owed either way.`,
    trigger: 'creative_job_let_go',
    dedupe: `${requestId}:${String(row.picked_at)}`,
  });
  return NextResponse.json({ request: toTeamRequestView(data as Record<string, unknown>) });
}
