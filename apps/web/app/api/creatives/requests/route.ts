import { NextRequest, NextResponse } from 'next/server';
import { ensureReleaseTeamReadAccess, ensureReleaseTeamWriteAccess } from '@/lib/release-access-server';
import { loadWorkspaceAccessContext } from '@/lib/tasks-server';
import { resolvePitcherName } from '@/app/api/pitching/_shared';
import { CREATIVE_KINDS, parseCreativeRequest, toTeamRequestView } from '@/lib/creative-portal';
import { CREATIVE_PROFILES_TABLE, CREATIVE_REQUESTS_TABLE } from '@/lib/creative-portal-server';
import {
  TEAM_SELECT,
  flagOffResponse,
  isCreativeJobsEnabled,
  loadCreativeWorkUrls,
  loadWorkspaceIdForOwner,
  requireTeamUser,
} from '../_shared';

// GET  /api/creatives/requests?releaseId=<id>  this rollout's jobs (or every
//      job the team can see when no rollout is named), plus how many approved
//      creatives do each kind of work.
// POST /api/creatives/requests  { releaseId, kind, brief, budget, dueOn }
//      posts a job. Anyone who can edit the rollout can post; nothing is paid
//      until a creative picks it.

export const dynamic = 'force-dynamic';

const LIST_LIMIT = 200;

async function audience(adminClient: Parameters<typeof loadCreativeWorkUrls>[0]): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  const results = await Promise.all(
    CREATIVE_KINDS.map((kind) =>
      adminClient
        .from(CREATIVE_PROFILES_TABLE)
        .select('user_id', { count: 'exact', head: true })
        .contains('kinds', [kind])
        .is('paused_at', null)
    )
  );
  CREATIVE_KINDS.forEach((kind, index) => {
    counts[kind] = results[index]?.count ?? 0;
  });
  return counts;
}

export async function GET(request: NextRequest) {
  if (!isCreativeJobsEnabled()) return flagOffResponse();
  const auth = await requireTeamUser(request);
  if ('error' in auth && auth.error) return auth.error;
  const { user, adminClient } = auth;

  const releaseId = new URL(request.url).searchParams.get('releaseId')?.trim() || '';
  let query = adminClient
    .from(CREATIVE_REQUESTS_TABLE)
    .select(TEAM_SELECT)
    .order('created_at', { ascending: false })
    .limit(LIST_LIMIT);

  if (releaseId) {
    const access = await ensureReleaseTeamReadAccess(adminClient, releaseId, user);
    if ('error' in access) return access.error;
    query = query.eq('release_id', releaseId);
  } else {
    const context = await loadWorkspaceAccessContext(adminClient, user as never);
    const owners = Array.from(new Set([user.id, ...context.releaseOwnerIds]));
    query = query.in('owner_user_id', owners);
  }

  const [{ data, error }, counts] = await Promise.all([query, audience(adminClient)]);
  if (error) return NextResponse.json({ error: 'Could not load the jobs.' }, { status: 500 });
  const rows = (data || []) as Array<Record<string, unknown>>;
  const urls = await loadCreativeWorkUrls(adminClient, rows.map((row) => String(row.creative_user_id || '')));

  return NextResponse.json(
    {
      requests: rows.map((row) => toTeamRequestView(row, urls.get(String(row.creative_user_id || '')) ?? null)),
      audience: counts,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: NextRequest) {
  if (!isCreativeJobsEnabled()) return flagOffResponse();
  const auth = await requireTeamUser(request);
  if ('error' in auth && auth.error) return auth.error;
  const { user, adminClient } = auth;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const releaseId = typeof body.releaseId === 'string' ? body.releaseId.trim() : '';
  if (!releaseId) return NextResponse.json({ error: 'Pick a rollout first.' }, { status: 400 });

  const parsed = parseCreativeRequest(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error, field: parsed.field }, { status: 400 });

  const access = await ensureReleaseTeamWriteAccess(adminClient, releaseId, user);
  if ('error' in access) return access.error;
  const release = access.release;

  const [workspaceId, posterName] = await Promise.all([
    loadWorkspaceIdForOwner(adminClient, release.ownerUserId),
    resolvePitcherName(adminClient, user),
  ]);

  const { data, error } = await adminClient
    .from(CREATIVE_REQUESTS_TABLE)
    .insert({
      // Stamped with the RELEASE owner, never the teammate posting: the job is
      // the team's, the same rule every other rollout record follows.
      owner_user_id: release.ownerUserId,
      workspace_id: workspaceId,
      release_id: release.id,
      created_by: user.id,
      kind: parsed.request.kind,
      brief: parsed.request.brief,
      budget_kobo: parsed.request.budgetKobo,
      due_on: parsed.request.dueOn,
      status: 'open',
      release_title: release.title,
      artist_name: release.artistName,
      poster_name: posterName,
    })
    .select(TEAM_SELECT)
    .maybeSingle();
  if (error || !data) {
    console.error('[creatives] post failed', error?.message);
    return NextResponse.json({ error: 'Could not post it. Try again.' }, { status: 500 });
  }
  return NextResponse.json({ request: toTeamRequestView(data as Record<string, unknown>) }, { status: 201 });
}
