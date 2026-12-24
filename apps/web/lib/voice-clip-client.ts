import { needsGoogleVoiceConsent } from '@/lib/google-voice-consent';
import { useGoogleVoiceStore } from '@/stores/useGoogleVoiceStore';

/**
 * Send one recording to be turned into text. When the server answers that only
 * Google can do it now, ask the person and, on a yes, send the SAME recording
 * again, so nobody has to say it twice. Asks at most once per clip; a no leaves
 * the server's own sentence for the caller to show.
 */
export async function postVoiceClip(endpoint: string, token: string, form: FormData): Promise<Response> {
  const send = () =>
    fetch(endpoint, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });

  const response = await send();
  const payload = await response.clone().json().catch(() => null);
  if (!needsGoogleVoiceConsent(response.status, payload)) return response;
  return (await useGoogleVoiceStore.getState().ask()) ? send() : response;
}
