import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { bad, projectGate, readJson } from '../../../_shared';
import { FEEDBACK_BUCKET, feedbackFolder } from '@/lib/feedback/server';
import { validateCover, validateStoredAudio } from '@/lib/feedback/rules';
import { ASSET_UPLOAD_URL_TTL_SECONDS, sanitizeFileName } from '@/lib/asset-helpers';

/**
 * Step 1 of an upload: a signed storage URL the browser PUTs the file to, so
 * the audio never passes through a function. The folder is fixed to this
 * project's, and only compressed audio (or a cover image) is accepted: the
 * browser converts WAV and FLAC to MP3 before it asks.
 */
export async function POST(request: NextRequest, context: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await context.params;
  const gate = await projectGate(request, projectId, true);
  if ('error' in gate) return gate.error;
  const body = await readJson(request);
  if (!body) return bad('JSON body is required.');

  const kind = body.kind === 'cover' ? 'cover' : 'audio';
  const mime = typeof body.mime_type === 'string' ? body.mime_type.trim().toLowerCase() : '';
  const size = Number(body.file_size);
  const fileName = typeof body.file_name === 'string' && body.file_name.trim() ? body.file_name.trim() : kind;
  const check = kind === 'cover' ? validateCover({ type: mime, size }) : validateStoredAudio({ type: mime, size });
  if (!check.ok) return bad(check.error);

  const path = `${feedbackFolder(projectId)}${kind === 'cover' ? 'cover-' : ''}${randomUUID()}-${sanitizeFileName(fileName)}`;
  const { data, error } = await gate.admin.storage.from(FEEDBACK_BUCKET).createSignedUploadUrl(path);
  if (error || !data?.signedUrl) return NextResponse.json({ error: 'Could not start the upload.' }, { status: 500 });
  return NextResponse.json({ upload_url: data.signedUrl, storage_path: path, expires_in: ASSET_UPLOAD_URL_TTL_SECONDS });
}
