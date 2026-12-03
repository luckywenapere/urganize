import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/feedback/server';
import { loadListenSong, signedSongAudioUrl } from '@/lib/songs/server';

/**
 * The audio behind a pitched song's page (#1501). PUBLIC: the token is the only
 * key, so a curator needs no account. A redirect to a short signed link to the
 * MP3 copy, never cached, so a removed song stops playing at once. Storage
 * answers Range requests, so seeking works. No paywall check, on purpose.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const admin = createServiceClient();
  if (!admin) return NextResponse.json({ error: 'Server environment is not configured' }, { status: 500 });
  const song = await loadListenSong(admin, token);
  if (!song) return NextResponse.json({ error: 'This song is no longer available.' }, { status: 404 });
  const url = await signedSongAudioUrl(admin, song.audioPath);
  if (!url) return NextResponse.json({ error: 'Could not play that.' }, { status: 502 });
  const response = NextResponse.redirect(url, 302);
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
