import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { readJson, songGate } from '../../_shared';
import { SONG_BUCKET } from '@/lib/songs/server';
import { songFolder } from '@/lib/songs/rules';
import { validateStoredAudio } from '@/lib/feedback/rules';
import { ASSET_UPLOAD_URL_TTL_SECONDS, sanitizeFileName } from '@/lib/asset-helpers';

/**
 * Step 1 of a song upload (#1501): a signed storage URL the browser PUTs the
 * file to, so the audio never passes through a function. Only compressed audio
 * is stored: the browser turns WAV and FLAC into MP3 before it asks, so the
 * master never leaves the team (the feedback links rule).
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ songId: string }> }) {
  const { songId } = await params;
  const gate = await songGate(request, songId, true);
  if ('error' in gate) return gate.error;
  const body = await readJson(request);
  const mime = typeof body.mime_type === 'string' ? body.mime_type.trim().toLowerCase() : '';
  const size = Number(body.file_size);
  const check = validateStoredAudio({ type: mime, size });
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
  const fileName = typeof body.file_name === 'string' && body.file_name.trim() ? body.file_name.trim() : 'song.mp3';
  const path = `${songFolder(songId)}${randomUUID()}-${sanitizeFileName(fileName)}`;
  const { data, error } = await gate.context.admin.storage.from(SONG_BUCKET).createSignedUploadUrl(path);
  if (error || !data?.signedUrl) return NextResponse.json({ error: 'Could not start the upload.' }, { status: 500 });
  return NextResponse.json({ upload_url: data.signedUrl, storage_path: path, expires_in: ASSET_UPLOAD_URL_TTL_SECONDS });
}
