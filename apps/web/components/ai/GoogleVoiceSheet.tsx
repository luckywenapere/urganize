'use client';

import { Mic } from '@/components/icons';

import { ConsentDialog } from './ConsentDialog';
import { useAuthStore } from '@/lib/auth-store';
import { GOOGLE_VOICE_COPY } from '@/lib/google-voice-consent';
import { useGoogleVoiceStore } from '@/stores/useGoogleVoiceStore';

/**
 * "Use Google for voice?" (#1724). Mounted once by AppShell; opens only when a
 * recording just failed because OpenAI is down and this person has not agreed.
 */
export function GoogleVoiceSheet() {
  const open = useGoogleVoiceStore((state) => state.open);
  const answer = useGoogleVoiceStore((state) => state.answer);
  const save = useAuthStore((state) => state.updateGoogleVoiceConsent);

  if (!open) return null;

  return (
    <ConsentDialog
      icon={<Mic className="h-4 w-4" aria-hidden="true" />}
      title={GOOGLE_VOICE_COPY.title}
      agreeLabel={GOOGLE_VOICE_COPY.agree}
      declineLabel={GOOGLE_VOICE_COPY.decline}
      onDecline={() => answer(false)}
      onAgree={async () => {
        await save(true);
        answer(true);
      }}
    >
      {GOOGLE_VOICE_COPY.body.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </ConsentDialog>
  );
}
