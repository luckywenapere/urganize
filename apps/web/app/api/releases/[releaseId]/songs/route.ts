import { NextRequest, NextResponse } from 'next/server';
import { readJson, releaseSongsGate, type ReleaseSongsContext } from '@/app/api/songs/_shared';
import { addReleaseSong, listReleaseSongs } from '@/lib/songs/server';
import { isSongOut, parseSongTitle } from '@/lib/songs/rules';
import { loadLiveSmartLinkUrl } from '@/lib/altlink/server';

/**
 * The songs a rollout can pitch (#1501): GET lists them with their newest file,
 * whether the rollout is out (then pitches send the smart link) and that link.
 * POST adds a song straight to the rollout, for a rollout made with no project.
 */

async function answer(context: ReleaseSongsContext, status = 200) {
  const songs = await listReleaseSongs(context.admin, context.releaseId);
  if (!songs) return NextResponse.json({ error: 'Could not load the songs.' }, { status: 500 });
  const out = isSongOut(context.releaseDate, Date.now());
  const smartLinkUrl = out ? await loadLiveSmartLinkUrl(context.admin, context.releaseId) : null;
  return NextResponse.json(
    {
      songs,
      out,
      smartLinkUrl,
      defaultTitle: context.releaseTitle,
    },
    { status, headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ releaseId: string }> }) {
  const { releaseId } = await params;
  const gate = await releaseSongsGate(request, releaseId, false);
  if ('error' in gate) return gate.error;
  return answer(gate.context);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ releaseId: string }> }) {
  const { releaseId } = await params;
  const gate = await releaseSongsGate(request, releaseId, true);
  if ('error' in gate) return gate.error;
  const body = await readJson(request);
  const title = parseSongTitle(body.title);
  if (!title) return NextResponse.json({ error: 'Give the song a name.' }, { status: 400 });
  const added = await addReleaseSong(gate.context.admin, {
    workspaceId: gate.context.workspaceId,
    releaseId,
    title,
  });
  if (!added.ok) return NextResponse.json({ error: added.error }, { status: added.status });
  const response = await answer(gate.context, 201);
  const data = (await response.json()) as Record<string, unknown>;
  return NextResponse.json({ ...data, songId: added.songId }, { status: 201 });
}
