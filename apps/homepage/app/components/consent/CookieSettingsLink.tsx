"use client";

// "Cookie settings" in the footer's Legal column (Linear URG-22). Saying no
// again has to be as easy as saying yes, so this forgets the answer and the
// cookie card comes back.

import { clearConsent } from "@/lib/consent";

export function CookieSettingsLink() {
  return (
    <button
      type="button"
      onClick={() => clearConsent()}
      className="text-left text-[var(--marketing-text-muted)] transition-colors hover:text-[var(--marketing-text)]"
    >
      Cookie settings
    </button>
  );
}
