/**
 * Which drops and phases of the path this person has already been counted as
 * seeing (#1723), so `rollout_path_viewed` fires once for each. Kept per person
 * in this browser, like "Not now" on the invite (rollout-path-snooze.ts), so
 * switching drops or reloading does not count again. When the browser refuses
 * to store anything, the in-memory copy still holds until the page reloads.
 *
 * Saved only once the cookie question is answered yes: until then the event is
 * waiting, not sent, and a tab closed first would lose that view for good.
 */

import { whenConsentDecided } from '@/lib/consent';
import { readPersistedState, writePersistedState } from '@/lib/persisted-state';

const VERSION = 1;
/** The newest ones kept; far more than the drops one person has coming up. */
const KEEP = 200;
const isKeyList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string');

const seenThisLoad = new Set<string>();

export function pathViewedKey(userId: string): string {
  return userId ? `urganize.home.path-viewed.${userId}` : '';
}

/** True the first time this person sees this drop in this phase, and never again. */
export function markPathViewed(userId: string, releaseId: string, phase: 'first_visit' | 'week'): boolean {
  const entry = `${releaseId}:${phase}`;
  const loaded = `${userId}:${entry}`;
  if (seenThisLoad.has(loaded)) return false;
  seenThisLoad.add(loaded);
  if (readSaved(userId).includes(entry)) return false;
  void whenConsentDecided().then((accepted) => {
    if (accepted) save(userId, entry);
  });
  return true;
}

function readSaved(userId: string): string[] {
  return readPersistedState(pathViewedKey(userId), VERSION, isKeyList) ?? [];
}

function save(userId: string, entry: string): void {
  try {
    const others = readSaved(userId).filter((saved) => saved !== entry);
    writePersistedState(pathViewedKey(userId), VERSION, [...others, entry].slice(-KEEP));
  } catch {
    // Storage is full or blocked: counting must never break Home.
  }
}
