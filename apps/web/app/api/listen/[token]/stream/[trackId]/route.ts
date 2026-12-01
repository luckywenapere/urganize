import { NextRequest, NextResponse } from 'next/server';
import { gone } from '../../../_shared';
import { createServiceClient, loadPlayableTracks, resolveListenLink, signedAudioUrl } from '@/lib/feedback/server';

/**
 * The audio for a listener's <audio> element: a redirect to a short signed
 * link to the COMPRESSED copy (the master never leaves the team). Never
 * cached, so turning a link off stops it at once. Storage still answers Range
 * requests, so seeking works.
 */
export async function GET(_request: NextRequest, context: { params: Promise<{ token: string; trackId: string }> }) {
  const { token, trackId } = await context.params;
  const admin = createServiceClient();
  if (!admin) return NextResponse.json({ error: 'Server environment is not configured' }, { status: 500 });
  const link = await resolveListenLink(admin, token);
  if (!link) return gone();
  const entry = (await loadPlayableTracks(admin, link.project.id)).find((candidate) => candidate.track.id === trackId);
  if (!entry) return gone();
  const url = await signedAudioUrl(admin, entry.version.audioPath);
  if (!url) return NextResponse.json({ error: 'Could not play that.' }, { status: 502 });
  const response = NextResponse.redirect(url, 302);
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
