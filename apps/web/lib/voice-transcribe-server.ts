// SERVER ONLY. The one call to the speech model, shared by UrgAns's transcribe
// route (app/api/urgans/transcribe) and the rollout ideas mic
// (app/api/releases/[releaseId]/ideas/transcribe). Each route keeps its own
// gate, its own daily-cap check and its own billing-event write, so the guards
// on each route still read them in place; only the upstream request lives here.
//
// The clip is streamed through and NEVER stored: no storage write, no insert.

import { transcribeModelsFor } from '@/lib/ai/audio-models';
import { GOOGLE_VOICE_CONSENT_CODE, GOOGLE_VOICE_CONSENT_STATUS, GOOGLE_VOICE_COPY } from '@/lib/google-voice-consent';
import { parseTranscription } from '@/lib/urgans-voice';

/** The time for one clip, however many models it takes. */
export const TRANSCRIBE_TIMEOUT_MS = 30_000;

/** Too little time left to start another model. */
const MIN_ATTEMPT_MS = 5_000;

/** Our key, our wallet or the clip's size: another model answers the same. */
const FINAL_STATUSES = new Set([401, 402, 403, 413]);

export type TranscriptionConfig = { apiKey: string; model: string; baseURL: string };

export type TranscriptionResult =
  | { ok: true; text: string; rawBody: unknown; model: string }
  | { ok: false; status: number; error: string; code?: typeof GOOGLE_VOICE_CONSENT_CODE };

/** The body a route sends for a failure. The code is what makes the browser ask about Google. */
export function transcriptionFailureBody(result: { error: string; code?: string }): { error: string; code?: string } {
  return result.code ? { error: result.error, code: result.code } : { error: result.error };
}

/** The gateway's reason for a refusal, short enough to log and without our key. */
async function readReason(response: Response, apiKey: string): Promise<string> {
  const body = await response.text().catch(() => '');
  return body.split(apiKey).join('[key]').replace(/\s+/g, ' ').slice(0, 300);
}

/**
 * Forward a clip to `${baseURL}/audio/transcriptions` (the OpenAI multipart
 * shape) and read the text back. When a model fails, the next one is asked
 * (transcribeModelsFor), all inside one time budget. `model` is the one that
 * answered. Never throws.
 *
 * Another company's model is asked only when every OpenAI one has failed and
 * `mayUseGoogle` says yes. It is read at that point and not before, so a clip
 * OpenAI answers costs no database read. No answer means no.
 */
export async function requestTranscription(input: {
  config: TranscriptionConfig;
  file: File;
  hint?: string | null;
  timeoutMs?: number;
  mayUseGoogle: () => Promise<boolean>;
}): Promise<TranscriptionResult> {
  const { config, file } = input;
  const hint = typeof input.hint === 'string' ? input.hint.trim() : '';
  const deadline = Date.now() + (input.timeoutMs ?? TRANSCRIBE_TIMEOUT_MS);
  let failure: TranscriptionResult = {
    ok: false,
    status: 502,
    error: 'Voice hit an error. Try again later, or type instead.',
  };

  const { open, withPermission } = transcribeModelsFor(config.model);
  let allowed = false;

  for (const [index, model] of [...open, ...withPermission].entries()) {
    if (withPermission.includes(model) && !allowed) {
      allowed = await input.mayUseGoogle().catch(() => false);
      if (!allowed) {
        return {
          ok: false,
          status: GOOGLE_VOICE_CONSENT_STATUS,
          error: GOOGLE_VOICE_COPY.refused,
          code: GOOGLE_VOICE_CONSENT_CODE,
        };
      }
    }
    const timeLeft = deadline - Date.now();
    if (index > 0 && timeLeft < MIN_ATTEMPT_MS) break;

    // Never set Content-Type by hand: fetch derives the boundary from the body.
    const upstreamForm = new FormData();
    upstreamForm.append('file', file, file.name || 'audio');
    upstreamForm.append('model', model);
    upstreamForm.append('language', 'en');
    upstreamForm.append('response_format', 'json');
    if (hint) upstreamForm.append('prompt', hint);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeLeft);
    try {
      const upstream = await fetch(`${config.baseURL}/audio/transcriptions`, {
        method: 'POST',
        body: upstreamForm,
        signal: controller.signal,
        headers: { Authorization: `Bearer ${config.apiKey}` },
      });

      if (!upstream.ok) {
        console.error(
          `[voice-transcribe] ${model} returned ${upstream.status}: ${await readReason(upstream, config.apiKey)}`
        );
        failure =
          upstream.status === 429
            ? { ok: false, status: 503, error: 'Voice is busy right now. Try again in a moment.' }
            : { ok: false, status: 502, error: 'Voice hit an error. Try again later, or type instead.' };
        if (FINAL_STATUSES.has(upstream.status)) break;
        continue;
      }

      const rawText = await upstream.text();
      let rawBody: unknown = rawText;
      try {
        rawBody = JSON.parse(rawText);
      } catch {
        // A bare string is fine: parseTranscription reads it.
      }

      const text = parseTranscription(rawBody);
      if (!text) return { ok: false, status: 422, error: "Didn't catch that. Try again." };
      return { ok: true, text, rawBody, model };
    } catch (error) {
      const isAbort = (error as { name?: string } | null)?.name === 'AbortError';
      if (isAbort) return { ok: false, status: 504, error: 'That took too long. Try a shorter clip.' };
      // The gateway itself could not be reached, which is the same for every model.
      return { ok: false, status: 503, error: 'Voice is unreachable right now. Try again in a moment.' };
    } finally {
      clearTimeout(timer);
    }
  }

  return failure;
}
