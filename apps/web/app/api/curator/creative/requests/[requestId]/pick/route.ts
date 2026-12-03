import { NextRequest, NextResponse } from 'next/server';
import { loadWorkspaceAccessContext } from '@/lib/tasks-server';
import {
  CREATIVE_KIND_LABELS,
  CREATIVE_REQUEST_CREATIVE_COLUMNS,
  isCreativeKind,
  isCreativeRequestStatus,
  payByFrom,
  pickRefusal,
  toCreativeRequestView,
} from '@/lib/creative-portal';
import {
  CREATIVE_REQUESTS_TABLE,
  countActiveJobs,
  loadActivePayout,
  noticeToTeam,
} from '@/lib/creative-portal-server';
import { creativeFlagOff, isCreativeJobsEnabled, requireCreativeUser } from '../../../_shared';

// POST /api/curator/creative/requests/<id>/pick — first to pick gets it
// (founder call on #1507). The checks run first so a creative is told plainly
// why they cannot, and then ONE conditional update (where status = 'open') is
// what makes first-to-pick real: two creatives tapping at once both pass the
// checks, and only one of them updates a row. The other is told someone picked
// it first.

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, context: { params: Promise<{ requestId: string }> }) {
  if (!isCreativeJobsEnabled()) return creativeFlagOff();
  const auth = await requireCreativeUser(request);
  if ('error' in auth) return auth.error;
  const { adminClient, user, profile } = auth;

  const { requestId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(requestId || '')) {
    return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
  }

  const { data: found, error } = await adminClient
    .from(CREATIVE_REQUESTS_TABLE)
    .select(`${CREATIVE_REQUEST_CREATIVE_COLUMNS},owner_user_id,release_id,created_by`)
    .eq('id', requestId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'Could not load the job.' }, { status: 500 });
  if (!found) return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
  const row = found as Record<string, unknown>;
  if (!isCreativeKind(row.kind) || !isCreativeRequestStatus(row.status)) {
    return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
  }

  const access = await loadWorkspaceAccessContext(adminClient, user as never);
  const owner = String(row.owner_user_id || '');
  const [payout, activeJobs] = await Promise.all([
    loadActivePayout(adminClient, user.id),
    countActiveJobs(adminClient, user.id),
  ]);

  const refusal = pickRefusal({
    requestStatus: row.status,
    requestKind: row.kind,
    creativeKinds: profile.kinds,
    creativePaused: profile.paused,
    hasActivePayoutAccount: Boolean(payout),
    activeJobs,
    isOwnTeam: owner === user.id || access.releaseOwnerIds.includes(owner),
  });
  if (refusal) {
    const taken = row.status !== 'open';
    return NextResponse.json({ error: refusal, code: taken ? 'taken' : 'refused' }, { status: taken ? 409 : 403 });
  }

  const { data: name } = await adminClient
    .from('curator_profiles')
    .select('display_name')
    .eq('user_id', user.id)
    .maybeSingle();
  const creativeName = String((name as Record<string, unknown> | null)?.display_name || '').slice(0, 120) || 'A creative';

  const now = new Date();
  const { data: claimed, error: claimError } = await adminClient
    .from(CREATIVE_REQUESTS_TABLE)
    .update({
      status: 'picked',
      creative_user_id: user.id,
      creative_name: creativeName,
      picked_at: now.toISOString(),
      pay_by: payByFrom(now),
    })
    .eq('id', requestId)
    .eq('status', 'open')
    .select(`${CREATIVE_REQUEST_CREATIVE_COLUMNS},release_id,owner_user_id,created_by`)
    .maybeSingle();
  if (claimError) return NextResponse.json({ error: 'Could not pick it. Try again.' }, { status: 500 });
  if (!claimed) {
    return NextResponse.json({ error: 'Someone picked this first.', code: 'taken' }, { status: 409 });
  }

  const claimedRow = claimed as Record<string, unknown>;
  await noticeToTeam(adminClient, claimedRow, {
    title: `${creativeName} picked your job`,
    body: `${creativeName} picked ${CREATIVE_KIND_LABELS[row.kind]} for ${String(row.release_title || 'your rollout')}. Pay within 24 hours so they can start, or it goes back on the list.`,
    trigger: 'creative_job_picked',
    dedupe: `${requestId}:${user.id}`,
  });

  return NextResponse.json({ request: toCreativeRequestView(claimedRow, user.id) });
}
