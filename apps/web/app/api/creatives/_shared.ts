import { NextResponse } from 'next/server';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { ensureReleaseTeamReadAccess, ensureReleaseTeamWriteAccess } from '@/lib/release-access-server';
import { loadWorkspaceAccessContext } from '@/lib/tasks-server';
import { CREATIVE_REQUEST_TEAM_COLUMNS } from '@/lib/creative-portal';
import { CREATIVE_REQUESTS_TABLE } from '@/lib/creative-portal-server';
import { isCreativeJobsEnabled as creativeJobsSwitch } from '@/lib/creative-portal';

// The team side of the creative portal (issue #1507). Posting, paying and
// reviewing jobs. Behind the pitch payments flags: jobs move money.

export { requireTeamUser } from '@/app/api/pitching/_shared';

export const isCreativeJobsEnabled = (): boolean => creativeJobsSwitch();
export const flagOffResponse = () => NextResponse.json({ error: 'Not found.' }, { status: 404 });

export const TEAM_SELECT = `${CREATIVE_REQUEST_TEAM_COLUMNS},workspace_id,created_by,paystack_reference,authorization_url,checkout_started_at`;

/**
 * Load one request the caller's team can see. Through the release's own access
 * rule when it still has a release, so artist scope and guests behave exactly
 * as on every other rollout page; through the team owner list otherwise.
 * 404 for anything they cannot see, never 403 that confirms it exists.
 */
export async function loadTeamRequest(
  adminClient: SupabaseClient,
  user: User,
  requestId: string,
  write: boolean
): Promise<{ error: NextResponse } | { row: Record<string, unknown> }> {
  const notFound = { error: NextResponse.json({ error: 'Job not found.' }, { status: 404 }) };
  if (!/^[0-9a-f-]{36}$/i.test(requestId || '')) return notFound;

  const { data, error } = await adminClient
    .from(CREATIVE_REQUESTS_TABLE)
    .select(TEAM_SELECT)
    .eq('id', requestId)
    .maybeSingle();
  if (error) return { error: NextResponse.json({ error: 'Could not load the job.' }, { status: 500 }) };
  if (!data) return notFound;
  const row = data as Record<string, unknown>;

  const releaseId = String(row.release_id || '');
  if (releaseId) {
    const access = write
      ? await ensureReleaseTeamWriteAccess(adminClient, releaseId, user)
      : await ensureReleaseTeamReadAccess(adminClient, releaseId, user);
    if ('error' in access) return access.error.status === 403 ? { error: access.error } : notFound;
    return { row };
  }

  const owner = String(row.owner_user_id || '');
  if (owner === user.id) return { row };
  const context = await loadWorkspaceAccessContext(adminClient, user as never);
  return context.releaseOwnerIds.includes(owner) ? { row } : notFound;
}

export async function loadWorkspaceIdForOwner(adminClient: SupabaseClient, ownerUserId: string): Promise<string | null> {
  const { data } = await adminClient.from('workspaces').select('id').eq('owner_id', ownerUserId).maybeSingle();
  return data ? String((data as Record<string, unknown>).id) : null;
}

export async function loadCreativeWorkUrls(
  adminClient: SupabaseClient,
  userIds: string[]
): Promise<Map<string, string>> {
  const ids = Array.from(new Set(userIds.filter(Boolean)));
  const map = new Map<string, string>();
  if (!ids.length) return map;
  const { data } = await adminClient.from('creative_profiles').select('user_id,work_url').in('user_id', ids);
  for (const row of (data || []) as Array<Record<string, unknown>>) {
    if (typeof row.work_url === 'string' && row.work_url) map.set(String(row.user_id), row.work_url);
  }
  return map;
}
