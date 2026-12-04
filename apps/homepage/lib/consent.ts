// Cookie consent for the marketing site (Linear URG-22, NDPA 2023 and GAID
// 2025 Art.19). A deliberate copy of apps/web/lib/consent.ts, which has the
// tests: apps/homepage cannot import from apps/web, and the two sites sit on
// different domains, so each keeps its own answer anyway. Keep them in step.
// The only addition here is clearConsent, which the footer's "Cookie
// settings" link uses to ask again.
//
// Trackers that are not strictly needed (PostHog, Microsoft Clarity) may only
// load after a clear yes. This module is the one place that answer lives, so
// the banner, the Settings switch and every tracker read the same thing.
//
// Stored in localStorage on this browser. An Accept lasts 12 months and a
// Reject 6 months, then we ask again. Nothing is sent to the server: the
// choice is about this browser, and a server copy would itself be a record we
// would have to explain.
//
// Fails CLOSED: if storage cannot be read the answer is "not decided", so
// nothing loads. If it cannot be written, the choice still holds for this page
// (kept in memory), and the banner asks again next visit.

export type ConsentChoice = 'accepted' | 'rejected';

export const CONSENT_STORAGE_KEY = 'urganize.consent';
const VERSION = 1;
const DAY = 24 * 60 * 60 * 1000;
export const ACCEPT_LIFETIME_MS = 365 * DAY;
export const REJECT_LIFETIME_MS = 182 * DAY;

type StoredConsent = { v: number; choice: ConsentChoice; at: number };

/** The choice a stored value still stands for at `now`, or null when there is
 * none, it is unreadable, or it has run out. Pure, so it is tested. */
export function resolveConsent(raw: string | null, now: number): ConsentChoice | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const { v, choice, at } = parsed as Partial<StoredConsent>;
  if (v !== VERSION) return null;
  if (choice !== 'accepted' && choice !== 'rejected') return null;
  if (typeof at !== 'number' || !Number.isFinite(at) || at > now) return null;
  const lifetime = choice === 'accepted' ? ACCEPT_LIFETIME_MS : REJECT_LIFETIME_MS;
  return now - at < lifetime ? choice : null;
}

export function serializeConsent(choice: ConsentChoice, now: number): string {
  return JSON.stringify({ v: VERSION, choice, at: now } satisfies StoredConsent);
}

// ---- Browser state --------------------------------------------------------

let memoryChoice: ConsentChoice | null = null;
let memorySet = false;
const listeners = new Set<(choice: ConsentChoice | null) => void>();

export function readConsent(now: number = Date.now()): ConsentChoice | null {
  if (memorySet) return memoryChoice;
  if (typeof window === 'undefined') return null;
  try {
    return resolveConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY), now);
  } catch {
    return null;
  }
}

export function setConsent(choice: ConsentChoice, now: number = Date.now()) {
  memoryChoice = choice;
  memorySet = true;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, serializeConsent(choice, now));
    } catch {
      // Storage full or blocked: the choice still holds for this page.
    }
  }
  listeners.forEach((listener) => listener(choice));
}

export function subscribeConsent(listener: (choice: ConsentChoice | null) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Resolves true once this browser has accepted, false once it has rejected.
 * Waits while nothing is decided, so trackers chained on it start the moment
 * someone taps Accept. */
export function whenConsentDecided(): Promise<boolean> {
  const now = readConsent();
  if (now) return Promise.resolve(now === 'accepted');
  return new Promise((resolve) => {
    const stop = subscribeConsent((choice) => {
      if (!choice) return;
      stop();
      resolve(choice === 'accepted');
    });
  });
}

/** Forget the answer and show the question again (footer link). */
export function clearConsent() {
  memoryChoice = null;
  memorySet = true;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(CONSENT_STORAGE_KEY);
    } catch {
      // Blocked storage: the in-memory reset still reopens the card.
    }
  }
  listeners.forEach((listener) => listener(null));
}
