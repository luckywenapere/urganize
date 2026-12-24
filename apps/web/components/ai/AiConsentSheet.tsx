'use client';

import { useEffect } from 'react';
import { Sparkles } from '@/components/icons';

import { ConsentDialog } from './ConsentDialog';
import { AI_CONSENT_COPY, AI_CONSENT_EVENT, isAiConsentEnabled } from '@/lib/ai-consent';
import { useAuthStore } from '@/lib/auth-store';
import { useAiConsentStore } from '@/stores/useAiConsentStore';

/**
 * The one-time screen that asks before anything goes to an AI (Apple 5.1.2(i)).
 * Mounted once by AppShell. It opens when code calls ensureAiConsent(), and also
 * when a server refusal (403 ai_consent_required) reaches the browser's fetch
 * hook, so a path nobody wired up still asks instead of silently failing.
 */
export function AiConsentSheet() {
  const open = useAiConsentStore((state) => state.open);
  const ask = useAiConsentStore((state) => state.ask);
  const answer = useAiConsentStore((state) => state.answer);
  const updateAiConsent = useAuthStore((state) => state.updateAiConsent);

  // A server refusal opens the screen even when no code asked first.
  useEffect(() => {
    const onRefused = () => {
      void ask();
    };
    window.addEventListener(AI_CONSENT_EVENT, onRefused);
    return () => window.removeEventListener(AI_CONSENT_EVENT, onRefused);
  }, [ask]);

  // `open` can only become true in the browser, so the dialog never renders on
  // the server.
  if (!isAiConsentEnabled() || !open) return null;

  return (
    <ConsentDialog
      icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
      title={AI_CONSENT_COPY.title}
      agreeLabel={AI_CONSENT_COPY.agree}
      declineLabel={AI_CONSENT_COPY.decline}
      onDecline={() => answer(false)}
      onAgree={async () => {
        await updateAiConsent(true);
        answer(true);
      }}
    >
      <p>{AI_CONSENT_COPY.intro}</p>
      <p>{AI_CONSENT_COPY.sends}</p>
      <p>{AI_CONSENT_COPY.limits}</p>
      <p>
        {AI_CONSENT_COPY.choice}{' '}
        <a
          href="https://urganize.co/privacy"
          target="_blank"
          rel="noreferrer"
          className="underline text-content-primary"
        >
          Read the privacy policy
        </a>
        .
      </p>
    </ConsentDialog>
  );
}
