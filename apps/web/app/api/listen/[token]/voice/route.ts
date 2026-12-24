import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { clampSeconds, listenGate } from '../../_shared';
import { FEEDBACK_BUCKET, feedbackFolder } from '@/lib/feedback/server';
import { MAX_FEEDBACK_VOICE_BYTES, MAX_FEEDBACK_VOICE_SECONDS } from '@/lib/feedback/rules';
import { getTranscriptionConfig } from '@/lib/chappi/config';
import { requestTranscription } from '@/lib/voice-transcribe-server';

export const maxDuration = 60;

const VOICE_TYPES: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/mpeg': 'mp3',
};

/**
 * A listener's voice note, up to 30 seconds, pinned to where they were in the
 * song. Stored for the team to play back, and written out by the AI so the
 * artist can read it at a glance and it feeds the summary. A note that cannot
 * be written out is still kept: the team can always play it. Recording a new
 * one replaces the last.
 */
export async function POST(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: 'Send the voice note as a form.' }, { status: 400 });
  const gate = await listenGate(token, form.get('clientId'), form.get('trackId'));
  if ('error' in gate) return gate.error;
  const { admin, link, listenerKey, track, version } = gate;

  const file = form.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'No voice note came through.' }, { status: 400 });
  const type = (file.type || '').split(';')[0].trim().toLowerCase();
  const ext = VOICE_TYPES[type];
  if (!ext) return NextResponse.json({ error: 'That recording type is not supported.' }, { status: 400 });
  if (file.size <= 0 || file.size > MAX_FEEDBACK_VOICE_BYTES) {
    return NextResponse.json({ error: 'That voice note is too long. Keep it under 30 seconds.' }, { status: 413 });
  }
  const seconds = Math.max(1, Math.min(MAX_FEEDBACK_VOICE_SECONDS, clampSeconds(form.get('seconds'), 60)));
  const at = Math.min(clampSeconds(form.get('at')), version.durationSeconds ?? 3600);

  const path = `${feedbackFolder(link.project.id)}voice/${randomUUID()}.${ext}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const upload = await admin.storage.from(FEEDBACK_BUCKET).upload(path, bytes, { contentType: type, upsert: false });
  if (upload.error) return NextResponse.json({ error: 'The voice note did not save. Try again.' }, { status: 500 });

  const previous = await admin
    .from('feedback_responses')
    .select('voice_path')
    .eq('track_id', track.id)
    .eq('listener_key', listenerKey)
    .maybeSingle();
  const oldPath = (previous.data as { voice_path?: string | null } | null)?.voice_path;

  let transcript: string | null = null;
  let status: 'done' | 'failed' = 'failed';
  const config = getTranscriptionConfig();
  if (config) {
    const result = await requestTranscription({
      config,
      file: new File([bytes], `voice.${ext}`, { type }),
      hint: `Feedback on a song called ${track.title}.`,
      timeoutMs: 25_000,
      // A listener has no account to say yes with, so Google never hears them.
      mayUseGoogle: async () => false,
    });
    if (result.ok) {
      transcript = result.text.slice(0, 2000);
      status = 'done';
    }
  }

  const { error } = await admin.from('feedback_responses').upsert(
    {
      project_id: link.project.id,
      track_id: track.id,
      version_id: version.id,
      invite_id: link.invite?.id ?? null,
      listener_key: listenerKey,
      voice_path: path,
      voice_seconds: seconds,
      voice_at_seconds: at,
      transcript,
      transcript_status: status,
    },
    { onConflict: 'track_id,listener_key' }
  );
  if (error) {
    await admin.storage.from(FEEDBACK_BUCKET).remove([path]);
    return NextResponse.json({ error: 'The voice note did not save. Try again.' }, { status: 500 });
  }
  if (oldPath && oldPath !== path) await admin.storage.from(FEEDBACK_BUCKET).remove([oldPath]);
  return NextResponse.json({ ok: true, seconds, at, transcribed: status === 'done' });
}
