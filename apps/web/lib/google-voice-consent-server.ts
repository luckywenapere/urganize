import { hasAiConsent } from '@/lib/ai-consent';
import type { Db } from '@/lib/supabase/database';

/**
 * Has this person agreed that Google may hear their voice?
 *
 * It FAILS CLOSED, unlike lib/ai-consent-server.ts: anything unreadable means
 * no. A wrong yes sends a recording to a company they never agreed to; a wrong
 * no only asks the question again.
 */
export async function hasGoogleVoiceConsent(adminClient: Db, userId: string): Promise<boolean> {
  try {
    const { data, error } = await adminClient
      .from('profiles')
      .select('google_voice_consent_at')
      .eq('id', userId)
      .maybeSingle();
    if (error || !data) return false;
    return hasAiConsent(data.google_voice_consent_at);
  } catch {
    return false;
  }
}
