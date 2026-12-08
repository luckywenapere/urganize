"use client";

import { Check } from "lucide-react";
import { formatTierPrice, getTier, tierFeatures, type PricingTierId } from "@urganize/pricing";
import { useVisitorCurrency } from "@/lib/visitor-currency";
import { CurrencyToggle } from "@/app/components/pricing/CurrencyToggle";

// The two plans for one person on /for-artists (#1488, mock approved
// 2026-12-02). Every word and figure is read from @urganize/pricing, in the
// visitor's currency, so these cards cannot drift from /pricing or checkout.
// Monthly, like the homepage strip: the yearly price is on /pricing.
const ARTIST_TIERS: readonly PricingTierId[] = ["solo", "solo_plus"];

export function ArtistPlanCards() {
  const currency = useVisitorCurrency();
  return (
    <>
      <div className="mt-8 flex justify-center">
        <CurrencyToggle />
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2 md:gap-5">
        {ARTIST_TIERS.map((id, index) => {
          const tier = getTier(id);
          const features = tierFeatures(id, currency, "monthly");
          const price = formatTierPrice(id, "monthly", currency);
          const [amount, per] = (price ?? "").split("/");
          return (
            // data-visitor-price on the whole card: its lines carry money too
            // ("₦2,000 each"), so all of it waits for the currency swap.
            <div
              key={id}
              data-visitor-price
              className={`flex flex-col rounded-xl border bg-[var(--marketing-surface)] p-6 shadow-sm ${
                index === 1
                  ? "border-[color:var(--marketing-border-strong)]"
                  : "border-[color:var(--marketing-border)]"
              }`}
            >
              <h3 className="text-[1.05rem] font-semibold tracking-[-0.02em] text-[var(--marketing-text)]">
                {tier.label}
              </h3>
              <p className="mt-1 text-[0.9rem] leading-6 text-[var(--marketing-text-muted)] md:min-h-12">
                {tier.audience}
              </p>
              <p className="mt-4 flex items-baseline gap-1.5">
                <span className="text-[2.2rem] font-semibold tracking-[-0.04em] text-[var(--marketing-text)]">
                  {amount}
                </span>
                {per ? (
                  <span className="text-[0.9rem] text-[var(--marketing-text-muted)]">a {per}</span>
                ) : null}
              </p>
              <div className="my-5 h-px bg-[var(--marketing-border)]" />
              <p className="text-[0.82rem] font-medium text-[var(--marketing-text)]">{features.heading}</p>
              <ul className="mt-3 space-y-2.5">
                {features.lines.map((line) => (
                  <li
                    key={line}
                    className="flex items-start gap-2.5 text-[0.9rem] leading-6 text-[var(--marketing-text-muted)]"
                  >
                    <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-[var(--marketing-accent)]" />
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </>
  );
}
