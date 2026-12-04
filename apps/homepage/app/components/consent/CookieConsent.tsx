"use client";

// The cookie question on the marketing site (Linear URG-22). Same words and the
// same equal Reject / Accept pair as the app's card (apps/web
// CookieConsentBanner), in this site's own colours.
//
// It also owns Google Analytics: GA used to load from a <Script> in the root
// layout on every visit, before anyone was asked. Now it is injected here only
// after Accept, and switched off if someone later says no. PostHog
// (instrumentation-client.ts) and Formbricks (formbricks-provider.tsx) wait on
// the same answer. Vercel Analytics sets no cookies and stays as it was.

import { useEffect, useState } from "react";
import { readConsent, setConsent, subscribeConsent, type ConsentChoice } from "@/lib/consent";

const GA_ID = "G-X4PX21EV8K";

type GaWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
} & Record<string, unknown>;

function loadGoogleAnalytics() {
  const w = window as unknown as GaWindow;
  w[`ga-disable-${GA_ID}`] = false;
  if (document.getElementById("urganize-ga")) return;
  w.dataLayer = w.dataLayer || [];
  w.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  w.gtag("js", new Date());
  w.gtag("config", GA_ID);
  const script = document.createElement("script");
  script.id = "urganize-ga";
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(script);
}

function stopGoogleAnalytics() {
  // Google's own off switch for a tag that is already on the page.
  (window as unknown as GaWindow)[`ga-disable-${GA_ID}`] = true;
}

const BUTTON =
  "inline-flex h-10 flex-1 items-center justify-center rounded-full border border-[color:var(--marketing-border-strong)] bg-transparent px-4 text-sm font-medium text-[var(--marketing-text)] transition-colors hover:bg-[var(--marketing-surface-muted)]";

export function CookieConsent() {
  const [choice, setChoice] = useState<ConsentChoice | null | undefined>(undefined);

  useEffect(() => {
    const apply = (next: ConsentChoice | null) => {
      setChoice(next);
      if (next === "accepted") loadGoogleAnalytics();
      if (next === "rejected") stopGoogleAnalytics();
    };
    apply(readConsent());
    return subscribeConsent(apply);
  }, []);

  // undefined = not read yet (server render, first paint): show nothing, or
  // the card would flash at people who already answered.
  if (choice !== null) return null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-body"
      className="fixed inset-x-4 bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] z-[60] sm:left-auto sm:right-6 sm:w-[22rem]"
    >
      <div className="rounded-2xl border border-[color:var(--marketing-border)] bg-[var(--marketing-menu-bg,var(--marketing-surface))] p-4 shadow-[0_24px_70px_-40px_rgba(0,0,0,0.6)]">
        <p id="cookie-consent-title" className="text-sm font-semibold text-[var(--marketing-text)]">
          Cookies
        </p>
        <p id="cookie-consent-body" className="mt-1.5 text-sm leading-6 text-[var(--marketing-text-muted)]">
          We use cookies to see how people find and use this site. Nothing loads until you choose.{" "}
          <a href="/privacy" className="font-medium text-[var(--marketing-text)] underline underline-offset-[3px]">
            Privacy policy
          </a>
        </p>
        <div className="mt-4 flex items-center gap-2">
          <button type="button" onClick={() => setConsent("rejected")} className={BUTTON}>
            Reject
          </button>
          <button type="button" onClick={() => setConsent("accepted")} className={BUTTON}>
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
