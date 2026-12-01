import { NextRequest, NextResponse } from 'next/server';
import { bad, readJson, teamAuth } from '../_shared';
import {
  PROJECT_COLUMNS,
  ensureArtistOnRoster,
  newLinkToken,
  signedCoverUrl,
  toProjectRow,
} from '@/lib/feedback/server';
import { parseTitle } from '@/lib/feedback/rules';

/**
 * An artist's feedback projects (#1460), newest first, with how many tracks
 * each holds and when feedback last came in (the page works out "new" from
 * what this device last saw).
 */
export async function GET(request: NextRequest) {
  const auth = await teamAuth(request);
  if ('error' in auth) return auth.error;
  const artistId = request.nextUrl.searchParams.get('artistId') || '';
  if (!artistId) return bad('artistId is required.');
  const gate = await ensureArtistOnRoster(auth.admin, auth.user, artistId, false);
  if ('error' in gate) return gate.error;

  const { data, error } = await auth.admin
    .from('feedback_projects')
    .select(PROJECT_COLUMNS)
    .eq('artist_id', artistId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: 'Could not load the projects.' }, { status: 500 });
  const projects = (data || []).map(toProjectRow);
  const ids = projects.map((project) => project.id);

  const [tracks, responses, reactions] = ids.length
    ? await Promise.all([
        auth.admin.from('feedback_tracks').select('project_id').in('project_id', ids).is('deleted_at', null),
        auth.admin.from('feedback_responses').select('project_id,updated_at').in('project_id', ids).not('sent_at', 'is', null),
        auth.admin.from('feedback_reactions').select('project_id,created_at').in('project_id', ids),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  const trackCount = new Map<string, number>();
  for (const row of (tracks.data || []) as Array<{ project_id: string }>) {
    trackCount.set(row.project_id, (trackCount.get(row.project_id) ?? 0) + 1);
  }
  const feedbackTimes = new Map<string, string[]>();
  const add = (projectId: string, at: string) => {
    const list = feedbackTimes.get(projectId) ?? [];
    list.push(at);
    feedbackTimes.set(projectId, list);
  };
  for (const row of (responses.data || []) as Array<{ project_id: string; updated_at: string }>) add(row.project_id, row.updated_at);
  for (const row of (reactions.data || []) as Array<{ project_id: string; created_at: string }>) add(row.project_id, row.created_at);

  const list = await Promise.all(
    projects.map(async (project) => ({
      id: project.id,
      title: project.title,
      access: project.access,
      coverUrl: await signedCoverUrl(auth.admin, project.coverPath),
      trackCount: trackCount.get(project.id) ?? 0,
      feedbackTimes: (feedbackTimes.get(project.id) ?? []).sort().reverse().slice(0, 99),
      createdAt: project.createdAt,
    }))
  );
  return NextResponse.json({ projects: list });
}

/** A new project for an artist. Starts open to people you invite. */
export async function POST(request: NextRequest) {
  const auth = await teamAuth(request);
  if ('error' in auth) return auth.error;
  const body = await readJson(request);
  if (!body) return bad('JSON body is required.');
  const artistId = typeof body.artistId === 'string' ? body.artistId : '';
  if (!artistId) return bad('artistId is required.');
  const title = parseTitle(body.title) ?? 'Untitled project';

  const gate = await ensureArtistOnRoster(auth.admin, auth.user, artistId, true);
  if ('error' in gate) return gate.error;

  const { data, error } = await auth.admin
    .from('feedback_projects')
    .insert({
      owner_user_id: gate.artist.ownerUserId || auth.user.id,
      artist_id: artistId,
      title,
      access: 'invite',
      group_token: newLinkToken(),
      group_audience: 'fan',
      created_by: auth.user.id,
    })
    .select(PROJECT_COLUMNS)
    .single();
  if (error || !data) return NextResponse.json({ error: 'Could not start the project.' }, { status: 500 });
  return NextResponse.json({ project: { id: toProjectRow(data).id } }, { status: 201 });
}
