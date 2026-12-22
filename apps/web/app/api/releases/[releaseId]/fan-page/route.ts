import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, requireActiveAuthenticatedUser } from '@/app/api/_shared/auth';
import { ensureReleaseTeamReadAccess, ensureReleaseTeamWriteAccess } from '@/lib/release-access-server';
import { loadFanPageLink } from '@/lib/release-page-server';

// The drop's fan page address, for the menu's Fan page sheet (#1676).
// { url: null } means the page has nothing to show yet (no song on sale and no
// live smart link). Team-aware like the other scene routes: members read and
// write, a guest reads only, a non-member gets the existence-hiding 404.

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request: NextRequest, context: { params: Promise<{ releaseId: string }> }) {
  const auth = await requireActiveAuthenticatedUser(request);
  if ('error' in auth) return auth.error;
  const { releaseId } = await context.params;
  const admin = createAdminClient(auth.supabaseUrl);
  const access = await ensureReleaseTeamReadAccess(admin, releaseId, auth.user);
  if ('error' in access) return access.error;
  if (!admin) return NextResponse.json({ error: 'Server environment is not configured' }, { status: 500 });

  const canWrite = !('error' in (await ensureReleaseTeamWriteAccess(admin, releaseId, auth.user)));
  try {
    return NextResponse.json(await loadFanPageLink(admin, releaseId, canWrite));
  } catch (error) {
    console.error('[fan-page] link failed', { releaseId, message: error instanceof Error ? error.message : 'error' });
    return NextResponse.json({ error: 'Could not load the fan page.' }, { status: 500 });
  }
}
