"use client";

import { ArrowUp } from "lucide-react";

// "Back to top" on the footer's last line (#1482, mock v2, 2026-12-02). It
// replaces the floating phone-only button from 2026-08-25: the new footer
// puts it in the page's own bottom row, at every width, so nothing floats
// over the content. 44px tall on phones, 32px from md up.
export function BackToTopButton() {
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[color:var(--marketing-border)] px-4 text-[13px] text-[var(--marketing-text-muted)] transition-colors hover:text-[var(--marketing-text)] md:h-8 md:px-3"
    >
      <ArrowUp aria-hidden className="size-3.5" />
      Back to top
    </button>
  );
}
