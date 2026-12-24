/**
 * Permission for Google to turn somebody's voice into text (2026-12-24, #1724).
 *
 * Dictation goes to OpenAI. On 23 Dec 2026 our gateway refused every OpenAI
 * speech model for days, so there is a Google backup. Google is another company
 * than the one people were told about, so it hears a clip only after this person
 * says yes, and they are asked only when OpenAI has just failed them.
 *
 * Not the whole-app AI question (lib/ai-consent.ts), which has its own switch
 * and its own answer. Pure and client-safe.
 */
export const GOOGLE_VOICE_CONSENT_CODE = 'google_voice_consent_required';

/** 409: the clip was fine, but somebody has to answer a question first. Not 402
 *  (the paywall redirect) and not 403 (the whole-app AI screen's status). */
export const GOOGLE_VOICE_CONSENT_STATUS = 409;

export const GOOGLE_VOICE_COPY = {
  title: 'Use Google for voice?',
  body: [
    'OpenAI turns your voice into text, and it is down right now. Google can do it instead.',
    'If you agree, your recording goes to Google through a service called RodiumAi, only when OpenAI is down.',
    'You can say no and type. You can change this any time in Settings.',
  ],
  agree: 'Agree',
  decline: 'Not now',
  refused: 'Voice is down right now. Type it instead, or try again later.',
  settingsTitle: 'Google for voice',
  settingsOn: 'When OpenAI is down, your recordings go to Google to be turned into text.',
} as const;

/** Is this answer the server asking the Google question? */
export function needsGoogleVoiceConsent(status: number, payload: unknown): boolean {
  if (status !== GOOGLE_VOICE_CONSENT_STATUS) return false;
  if (typeof payload !== 'object' || payload === null) return false;
  return (payload as { code?: unknown }).code === GOOGLE_VOICE_CONSENT_CODE;
}
