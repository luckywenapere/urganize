'use client';

// The cookie question (Linear URG-22, mock docs/mocks/consent-banner, Option A).
//
// GAID 2025 Art.19: trackers that are not strictly needed load only after a
// clear yes, with Accept and Reject given equal weight, where people see it
// without scrolling. So the two buttons share one style on purpose; making
// Accept the filled one would break the rule this card exists to follow.
//
// The same card as the notification ask (PushPermissionPrompt), so nothing new
// to learn. It is not modal: the page behind stays usable, and until someone
// answers, nothing loads (lib/consent.ts). It shows on every page, public ones
// included, because PostHog would otherwise load on every page.

import { setConsent } from '@/lib/consent';
import { useConsent } from './useConsent';

const MOBILE_NAV_ENABLED = process.env.NEXT_PUBLIC_FEATURE_MOBILE_NAV === 'true';

const BUTTON =
  'motion-focus motion-press flex-1 rounded-lg border border-stroke-control bg-bg-surface px-4 py-2 text-sm font-semibold text-content-primary hover:bg-bg-hover';

export function CookieConsentBanner({ aboveNavBar }: { aboveNavBar: boolean }) {
  // Hidden until the stored answer is read (never during the server render),
  // so people who already answered never see it flash.
  const choice = useConsent();
  if (choice !== null) return null;

  const bottomClass =
    MOBILE_NAV_ENABLED && aboveNavBar
      ? 'mobile-nav-raise-card lg:bottom-6'
      : 'bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] lg:bottom-6';

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-body"
      className={`fixed inset-x-4 z-[145] sm:left-auto sm:right-6 sm:w-[22rem] ${bottomClass}`}
    >
      <div className="rounded-2xl border border-stroke-default bg-bg-surface p-4 shadow-[0_24px_70px_-40px_rgb(var(--shadow-ink)/calc(0.8*var(--shadow-alpha-scale)))]">
        <p id="cookie-consent-title" className="text-sm font-semibold text-content-primary">
          Cookies
        </p>
        <p id="cookie-consent-body" className="mt-1.5 text-sm leading-6 text-content-secondary">
          We use cookies to see how people use Urganize and to fix problems. Nothing loads until you choose.{' '}
          <a
            href="https://urganize.app/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="motion-focus font-semibold text-brand underline underline-offset-[3px]"
          >
            Privacy policy
          </a>
        </p>
        <div className="mt-4 flex items-center gap-2">
          <button type="button" onClick={() => setConsent('rejected')} className={BUTTON}>
            Reject
          </button>
          <button type="button" onClick={() => setConsent('accepted')} className={BUTTON}>
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
