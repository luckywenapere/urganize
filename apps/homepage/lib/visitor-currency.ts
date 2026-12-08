"use client";

import { useEffect, useSyncExternalStore } from "react";

// The currency this visitor sees prices in: naira or US dollars, picked with
// the Naira / Dollar toggle on the price sections (#1575). Naira is the default.
//
// There is no country check any more. It used to run on Vercel for every page
// view (proxy.ts, #1301) and every visit (/api/currency, #1120), which used up
// the free CPU allowance and paused the sites on 6 Dec 2026. Now the choice
// lives in this browser only, and every price on the page follows it at once.
//
// A visitor who picked dollars before gets them back on the next visit: an
// inline script in layout.tsx reads the same storage key and hides prices
// (data-visitor-price) until this module has swapped them, so naira never
// flashes.

export type VisitorCurrency = "NGN" | "USD";

/** Also read by the pre-paint script in app/layout.tsx. */
export const VISITOR_CURRENCY_STORAGE_KEY = "urg_currency";

let current: VisitorCurrency | null = null;
const listeners = new Set<() => void>();

function readSaved(): VisitorCurrency {
  try {
    return window.localStorage.getItem(VISITOR_CURRENCY_STORAGE_KEY) === "USD" ? "USD" : "NGN";
  } catch {
    return "NGN";
  }
}

function getSnapshot(): VisitorCurrency {
  if (current === null) current = readSaved();
  return current;
}

function getServerSnapshot(): VisitorCurrency {
  return "NGN";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Switch every price on the page, and remember the choice for next time. */
export function setVisitorCurrency(next: VisitorCurrency) {
  current = next;
  try {
    window.localStorage.setItem(VISITOR_CURRENCY_STORAGE_KEY, next);
  } catch {
    // Private browsing: the choice still holds for this page.
  }
  listeners.forEach((listener) => listener());
}

/** Show the prices the pre-paint script hid, now that they are right. */
function revealPrices() {
  try {
    document.documentElement.dataset.currencyReady = "1";
  } catch {
    // Nothing to reveal outside a browser.
  }
}

export function useVisitorCurrency(): VisitorCurrency {
  const currency = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  useEffect(() => {
    // Runs after the render that shows the saved currency has committed.
    revealPrices();
  }, [currency]);
  return currency;
}
