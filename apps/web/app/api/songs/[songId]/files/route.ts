import { NextRequest, NextResponse } from 'next/server';
import { readJson, songGate } from '../../_shared';
import { saveSongFile } from '@/lib/songs/server';
import { isOwnSongPath } from '@/lib/songs/rules';
import { validateStoredAudio } from '@/lib/feedback/rules';

/**
 * Step 3 of a song upload (#1501): record the file as the song's next version.
 * The path must sit in this song's own folder, so a body can never claim a file
 * that belongs to someone else.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ songId: string }> }) {
  const { songId } = await params;
  const gate = await songGate(request, songId, true);
  if ('error' in gate) return gate.error;
  const body = await readJson(request);
  if (!isOwnSongPath(songId, body.storage_path)) {
    return NextResponse.json({ error: 'That upload is not for this song.' }, { status: 400 });
  }
  const mime = typeof body.mime_type === 'string' ? body.mime_type.trim().toLowerCase() : '';
  const bytes = Number(body.file_size);
  const check = validateStoredAudio({ type: mime, size: bytes });
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
  const duration = Number(body.duration_seconds);
  const saved = await saveSongFile(gate.context.admin, {
    song: gate.context.song,
    path: body.storage_path,
    mime,
    bytes,
    durationSeconds: Number.isFinite(duration) && duration >= 1 && duration <= 3600 ? Math.round(duration) : null,
    fileName: typeof body.file_name === 'string' ? body.file_name.trim() : '',
    userId: gate.context.userId,
  });
  if (!saved.ok) return NextResponse.json({ error: saved.error }, { status: 500 });
  return NextResponse.json({ file: saved.file }, { status: 201 });
}
