"use client";

import { setVisitorCurrency, useVisitorCurrency, type VisitorCurrency } from "@/lib/visitor-currency";

const OPTIONS: ReadonlyArray<{ value: VisitorCurrency; label: string }> = [
  { value: "NGN", label: "₦ Naira" },
  { value: "USD", label: "$ Dollar" },
];

/** Naira or dollars for every price on the page (#1575). Same pill as the
 *  Monthly / Yearly switch on /pricing. */
export function CurrencyToggle({ className = "" }: { className?: string }) {
  const currency = useVisitorCurrency();
  return (
    <div
      role="radiogroup"
      aria-label="Show prices in"
      className={`inline-flex overflow-hidden rounded-full border border-[var(--marketing-border)] bg-[var(--marketing-surface-muted)] p-1 ${className}`}
    >
      {OPTIONS.map((option) => {
        const isActive = currency === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => setVisitorCurrency(option.value)}
            data-track="pricing_currency_switched"
            data-currency={option.value}
            className={`rounded-full px-5 py-2 text-sm font-medium tracking-[-0.01em] transition-colors ${
              isActive
                ? "bg-[var(--marketing-primary)] text-[var(--marketing-primary-text)]"
                : "text-[var(--marketing-text-muted)] hover:text-[var(--marketing-text)]"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
