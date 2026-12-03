import { NextRequest, NextResponse } from 'next/server';
import { loadWorkspaceAccessContext } from '@/lib/tasks-server';
import {
  CREATIVE_REQUEST_CREATIVE_COLUMNS,
  toCreativeRequestView,
} from '@/lib/creative-portal';
import { CREATIVE_PAYMENTS_TABLE, CREATIVE_REQUESTS_TABLE } from '@/lib/creative-portal-server';
import { creativeFlagOff, isCreativeJobsEnabled, requireCreativeUser } from '../_shared';

// GET /api/curator/creative/requests — what a creative sees:
//   open   requests for the kinds of work on their profile, newest first, not
//          from their own team
//   mine   every job they picked, newest first
//   earned what reached their bank, for the jobs tab
//
// Columns come from CREATIVE_REQUEST_CREATIVE_COLUMNS and every row is rebuilt
// field by field, so no release, owner or workspace id reaches a creative.

export const dynamic = 'force-dynamic';

const OPEN_LIMIT = 100;
const MINE_LIMIT = 100;

export async function GET(request: NextRequest) {
  if (!isCreativeJobsEnabled()) return creativeFlagOff();
  const auth = await requireCreativeUser(request);
  if ('error' in auth) return auth.error;
  const { adminClient, user, profile } = auth;

  const access = await loadWorkspaceAccessContext(adminClient, user as never);
  const ownTeam = new Set<string>([user.id, ...access.releaseOwnerIds]);

  const [openResult, mineResult, paymentsResult] = await Promise.all([
    profile.kinds.length && !profile.paused
      ? adminClient
          .from(CREATIVE_REQUESTS_TABLE)
          .select(`${CREATIVE_REQUEST_CREATIVE_COLUMNS},owner_user_id`)
          .eq('status', 'open')
          .in('kind', profile.kinds)
          .order('created_at', { ascending: false })
          .limit(OPEN_LIMIT)
      : Promise.resolve({ data: [], error: null }),
    adminClient
      .from(CREATIVE_REQUESTS_TABLE)
      .select(CREATIVE_REQUEST_CREATIVE_COLUMNS)
      .eq('creative_user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(MINE_LIMIT),
    adminClient
      .from(CREATIVE_PAYMENTS_TABLE)
      .select('request_id,creative_share_kobo,recovery_applied_kobo,status')
      .eq('creative_user_id', user.id),
  ]);

  if (openResult.error || mineResult.error) {
    return NextResponse.json({ error: 'Could not load jobs.' }, { status: 500 });
  }

  const open = ((openResult.data || []) as Array<Record<string, unknown>>)
    .filter((row) => !ownTeam.has(String(row.owner_user_id || '')))
    .map((row) => toCreativeRequestView(row, user.id));
  const mine = ((mineResult.data || []) as Array<Record<string, unknown>>).map((row) =>
    toCreativeRequestView(row, user.id)
  );

  const sentByRequest: Record<string, number> = {};
  let earnedKobo = 0;
  for (const row of (paymentsResult.data || []) as Array<Record<string, unknown>>) {
    if (row.status !== 'paid') continue;
    const sent = Math.max(0, (Number(row.creative_share_kobo) || 0) - (Number(row.recovery_applied_kobo) || 0));
    sentByRequest[String(row.request_id || '')] = sent;
    earnedKobo += sent;
  }

  return NextResponse.json(
    { open, mine, sentByRequest, earnedKobo },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
