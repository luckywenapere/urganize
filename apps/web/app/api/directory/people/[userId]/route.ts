import { NextResponse, type NextRequest } from 'next/server';
import { bioForPayload } from '@/lib/profile-kit';
import {
  PERSON_PROFILES_TABLE,
  asRow,
  createAdminClient,
  directoryDisabledResponse,
  isDirectoryFeatureEnabled,
  requireActiveAuthenticatedUser,
} from '../../_shared';

/**
 * One listed person's About and links, for their page on Crew (#1546, mock v4).
 *
 * The directory list deliberately carries no bio (lib/profile-bio-guard.test.ts),
 * so a card stays light and a bio is read only when somebody opens a person.
 * This is that read, with the same rules as everywhere else a bio leaves the
 * server:
 *  - only a profile its owner listed (visibility is not private),
 *  - the bio through bioForPayload, so an unclaimed profile never carries one,
 *  - links reduced to label and url, nothing else from the row.
 * Same gate as the Directory itself: the flag first, then a signed-in member.
 *
 * GET -> { bio: string | null, links: { label, url }[] }, or 404 for anyone not
 * listed, which is the same answer as somebody who does not exist.
 */

export const dynamic = 'force-dynamic';

const NOT_FOUND = () => NextResponse.json({ error: 'Person not found.' }, { status: 404 });

export async function GET(request: NextRequest, context: { params: Promise<{ userId: string }> }) {
  if (!isDirectoryFeatureEnabled()) return directoryDisabledResponse();

  const auth = await requireActiveAuthenticatedUser(request);
  if ('error' in auth) return auth.error;

  const { userId } = await context.params;
  if (!userId || !/^[0-9a-f-]{36}$/i.test(userId)) return NOT_FOUND();

  const admin = createAdminClient(auth.supabaseUrl);
  if (!admin) return NextResponse.json({ error: 'Server environment is not configured' }, { status: 500 });

  const { data, error } = await admin
    .from(PERSON_PROFILES_TABLE)
    .select('user_id, status, bio, links')
    .eq('user_id', userId)
    .neq('visibility', 'private')
    .maybeSingle();

  if (error) return NextResponse.json({ error: 'Could not read this person.' }, { status: 500 });
  if (!data) return NOT_FOUND();

  const row = asRow(data);
  const links = Array.isArray(row.links)
    ? (row.links as Record<string, unknown>[])
        .filter((entry) => typeof entry?.label === 'string' && typeof entry?.url === 'string')
        .filter((entry) => /^https?:\/\//i.test(String(entry.url)))
        .map((entry) => ({ label: String(entry.label), url: String(entry.url) }))
    : [];

  return NextResponse.json(
    {
      bio: bioForPayload({
        userId: row.user_id ? String(row.user_id) : null,
        status: row.status ? String(row.status) : null,
        bio: row.bio ? String(row.bio) : null,
      }),
      links,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
