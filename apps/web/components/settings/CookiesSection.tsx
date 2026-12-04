'use client';

import { Eye } from '@/components/icons';

import { setConsent } from '@/lib/consent';
import { useConsent } from '@/components/app/useConsent';
import { SettingRow, settingRowButtonClass } from './SettingRow';

/**
 * Where someone changes their cookie answer (Linear URG-22). The law asks that
 * saying no again is as easy as saying yes, so this is one button, the same
 * shape as the AI switch beside it. Turning it off stops PostHog and Clarity
 * at once (lib/analytics/client.ts, lib/analytics/clarity.ts).
 *
 * The answer belongs to this browser, not the account, because it is stored
 * here: another phone asks for itself.
 */
export function CookiesSection() {
  const choice = useConsent();
  const isOn = choice === 'accepted';

  return (
    <div className="py-6 first:pt-0 last:pb-0">
      <SettingRow
        icon={<Eye className={`h-4 w-4 ${isOn ? 'text-brand' : 'text-content-tertiary'}`} aria-hidden="true" />}
        title="Cookies"
        description={
          isOn
            ? 'On for this browser. We can see how you use Urganize, to fix problems.'
            : 'Off for this browser. Nothing tracks how you use Urganize.'
        }
        action={
          <button
            type="button"
            onClick={() => setConsent(isOn ? 'rejected' : 'accepted')}
            className={settingRowButtonClass(isOn)}
          >
            {isOn ? 'Turn off' : 'Turn on'}
          </button>
        }
      />
    </div>
  );
}
