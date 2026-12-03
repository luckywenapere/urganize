/**
 * Putting a song's audio into Urganize, the browser half (#1501). The same
 * three steps as feedback links (lib/feedback/upload.ts), whose MP3 encoder
 * this reuses:
 *
 *   0. WAV or FLAC becomes a 256 kbps MP3 here, so the master never leaves the
 *      team and the upload is light on mobile data.
 *   1. POST /api/songs/<id>/upload-url   a signed URL in this song's folder
 *   2. PUT the file to it                 straight to storage
 *   3. POST /api/songs/<id>/files         recorded as the song's next version
 */

import { compressToMp3, readAudioDuration } from '@/lib/feedback/upload';
import { audioTypeOf, needsCompression, validateSourceAudio } from '@/lib/feedback/rules';
import type { SongFileSummary } from './rules';

export type SongUploadStage = 'compressing' | 'uploading' | 'saving';

export type SongUploadOutcome = { ok: true; file: SongFileSummary } | { ok: false; error: string };

export async function uploadSongFile(params: {
  songId: string;
  token: string;
  file: File;
  onStage?: (stage: SongUploadStage, fraction?: number) => void;
}): Promise<SongUploadOutcome> {
  const { songId, token, onStage } = params;
  let file = params.file;
  const type = audioTypeOf(file);
  const check = validateSourceAudio({ name: file.name, type, size: file.size });
  if (!check.ok) return { ok: false, error: check.error };
  if (file.type !== type) file = new File([file], file.name, { type });

  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  try {
    const sourceName = file.name;
    if (needsCompression(type)) {
      onStage?.('compressing', 0);
      file = await compressToMp3(file, (fraction) => onStage?.('compressing', fraction));
    }
    const duration = await readAudioDuration(file);
    onStage?.('uploading');
    const start = await fetch(`/api/songs/${songId}/upload-url`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ file_name: file.name, mime_type: file.type, file_size: file.size }),
    });
    const target = (await start.json().catch(() => ({}))) as { upload_url?: string; storage_path?: string; error?: string };
    if (!start.ok || !target.upload_url || !target.storage_path) {
      return { ok: false, error: target.error || 'Could not start the upload.' };
    }
    const put = await fetch(target.upload_url, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
    if (!put.ok) return { ok: false, error: 'The upload stopped.' };
    onStage?.('saving');
    const saved = await fetch(`/api/songs/${songId}/files`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        storage_path: target.storage_path,
        file_name: sourceName,
        mime_type: file.type,
        file_size: file.size,
        duration_seconds: duration ?? undefined,
      }),
    });
    const data = (await saved.json().catch(() => ({}))) as { file?: SongFileSummary; error?: string };
    if (!saved.ok || !data.file) return { ok: false, error: data.error || 'The song uploaded but did not save.' };
    return { ok: true, file: data.file };
  } catch (err) {
    if (err instanceof DOMException || (err instanceof Error && /decod/i.test(err.message))) {
      return { ok: false, error: 'This phone could not read that file. Try an MP3 or WAV.' };
    }
    if (err instanceof TypeError) return { ok: false, error: 'The upload stopped. Check your network.' };
    return { ok: false, error: err instanceof Error ? err.message : 'The upload stopped.' };
  }
}

/** "48 MB" for the file row. */
export function fileSizeLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  return mb >= 10 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
}
