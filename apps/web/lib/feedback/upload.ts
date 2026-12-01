/**
 * Putting a song into a feedback project, the browser half (#1460).
 *
 *   0. WAV or FLAC is turned into a 256 kbps MP3 here, in the browser. Masters
 *      never leave the team, a listener streams something light on mobile
 *      data, and the server has no ffmpeg to do it there.
 *   1. POST /upload-url   a signed storage URL for this project's folder
 *   2. PUT the file to it  straight to storage, never through a function
 *   3. POST /tracks        record it as a new track, or the next version of one
 *
 * The MP3 encoder (LGPL) is loaded only when a lossless file is picked.
 */

import { audioTypeOf, needsCompression, validateCover, validateSourceAudio } from './rules';

export type UploadStage = 'compressing' | 'uploading' | 'saving';

export type FeedbackUploadOutcome =
  | { ok: true; trackId: string; versionNumber: number }
  | { ok: false; error: string };

const KBPS = 256;

/** How long the audio runs, read from the file's own header. Null when unknown. */
export function readAudioDuration(file: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      resolve(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    let settled = false;
    const finish = (value: number | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(null), 6000);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null);
    audio.onerror = () => finish(null);
    audio.src = url;
  });
}

/** Float samples (-1..1) to 16-bit, the encoder's input. */
export function floatTo16(samples: Float32Array): Int16Array {
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

/** WAV or FLAC in, MP3 out. Runs in small slices so the page stays usable. */
export async function compressToMp3(file: File, onProgress?: (fraction: number) => void): Promise<File> {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const context = new Ctx();
  let audio: AudioBuffer;
  try {
    audio = await context.decodeAudioData(await file.arrayBuffer());
  } finally {
    void context.close();
  }
  const { Mp3Encoder } = await import('@breezystack/lamejs');
  const channels = Math.min(2, audio.numberOfChannels);
  const encoder = new Mp3Encoder(channels, audio.sampleRate, KBPS);
  const left = floatTo16(audio.getChannelData(0));
  const right = channels === 2 ? floatTo16(audio.getChannelData(1)) : undefined;
  const parts: Uint8Array[] = [];
  const block = 1152 * 64;
  for (let i = 0; i < left.length; i += block) {
    const chunk = encoder.encodeBuffer(left.subarray(i, i + block), right?.subarray(i, i + block));
    if (chunk.length) parts.push(chunk);
    onProgress?.(Math.min(1, (i + block) / left.length));
    // Hand the thread back so the progress shows and the page does not freeze.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  const tail = encoder.flush();
  if (tail.length) parts.push(tail);
  const name = file.name.replace(/\.(wav|wave|flac)$/i, '') + '.mp3';
  return new File(parts as BlobPart[], name, { type: 'audio/mpeg' });
}

async function signedPut(projectId: string, token: string, kind: 'audio' | 'cover', file: File): Promise<string> {
  const response = await fetch(`/api/feedback/projects/${projectId}/upload-url`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, file_name: file.name, mime_type: file.type, file_size: file.size }),
  });
  const data = (await response.json().catch(() => ({}))) as { upload_url?: string; storage_path?: string; error?: string };
  if (!response.ok || !data.upload_url || !data.storage_path) throw new Error(data.error || 'Could not start the upload.');
  const put = await fetch(data.upload_url, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
  if (!put.ok) throw new Error('The upload did not finish. Try again.');
  return data.storage_path;
}

/** A song: compress if needed, upload, record. `trackId` makes it a new version. */
export async function uploadFeedbackSong(params: {
  projectId: string;
  token: string;
  file: File;
  trackId?: string;
  onStage?: (stage: UploadStage, fraction?: number) => void;
}): Promise<FeedbackUploadOutcome> {
  const { projectId, token, trackId, onStage } = params;
  let file = params.file;
  const type = audioTypeOf(file);
  const check = validateSourceAudio({ name: file.name, type, size: file.size });
  if (!check.ok) return { ok: false, error: check.error };
  if (file.type !== type) file = new File([file], file.name, { type });

  try {
    const sourceName = file.name;
    if (needsCompression(type)) {
      onStage?.('compressing', 0);
      file = await compressToMp3(file, (f) => onStage?.('compressing', f));
    }
    const duration = await readAudioDuration(file);
    onStage?.('uploading');
    const path = await signedPut(projectId, token, 'audio', file);
    onStage?.('saving');
    const response = await fetch(`/api/feedback/projects/${projectId}/tracks`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storage_path: path,
        file_name: sourceName,
        mime_type: file.type,
        file_size: file.size,
        duration_seconds: duration ?? undefined,
        track_id: trackId,
      }),
    });
    const data = (await response.json().catch(() => ({}))) as { trackId?: string; versionNumber?: number; error?: string };
    if (!response.ok || !data.trackId) return { ok: false, error: data.error || 'The song uploaded but did not save. Try again.' };
    return { ok: true, trackId: data.trackId, versionNumber: data.versionNumber ?? 1 };
  } catch (err) {
    if (err instanceof DOMException || (err instanceof Error && /decod/i.test(err.message))) {
      return { ok: false, error: 'This browser could not read that file. Try an MP3 or WAV.' };
    }
    return { ok: false, error: err instanceof Error ? err.message : 'The upload did not finish. Try again.' };
  }
}

/** The cover image. Returns the storage path to save on the project. */
export async function uploadFeedbackCover(projectId: string, token: string, file: File): Promise<string> {
  const check = validateCover({ type: file.type, size: file.size });
  if (!check.ok) throw new Error(check.error);
  return signedPut(projectId, token, 'cover', file);
}
