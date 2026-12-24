'use client';

import { useState } from 'react';
import { Mic } from '@/components/icons';

import { hasAiConsent } from '@/lib/ai-consent';
import { useAuthStore } from '@/lib/auth-store';
import { GOOGLE_VOICE_COPY } from '@/lib/google-voice-consent';
import { SettingRow, settingRowButtonClass } from './SettingRow';

/**
 * Where somebody takes back the yes they gave to "Use Google for voice?".
 * Shown only once they have said yes: before that there is nothing to change,
 * and the question comes to them when it is needed.
 */
export function GoogleVoiceSection() {
  const agreedAt = useAuthStore((state) => state.user?.google_voice_consent_at);
  const save = useAuthStore((state) => state.updateGoogleVoiceConsent);
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState('');

  if (!hasAiConsent(agreedAt)) return null;

  const turnOff = async () => {
    setIsWorking(true);
    setError('');
    try {
      await save(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update this setting.');
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <div className="py-6 first:pt-0 last:pb-0">
      <SettingRow
        icon={<Mic className="h-4 w-4 text-brand" aria-hidden="true" />}
        title={GOOGLE_VOICE_COPY.settingsTitle}
        description={GOOGLE_VOICE_COPY.settingsOn}
        action={
          <button
            type="button"
            onClick={() => void turnOff()}
            disabled={isWorking}
            className={settingRowButtonClass(true)}
          >
            {isWorking ? 'Working…' : 'Turn off'}
          </button>
        }
        error={error}
      />
    </div>
  );
}
