/**
 * Where this browser last opened each feedback link (#1460), for the "new"
 * count. Device only: a fresh browser counts everything as new.
 */

export const FEEDBACK_SEEN_KEY = 'urganize.feedback.seen';

export function readSeen(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(FEEDBACK_SEEN_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function markSeen(feedbackId: string) {
  try {
    const all = readSeen();
    all[feedbackId] = new Date().toISOString();
    window.localStorage.setItem(FEEDBACK_SEEN_KEY, JSON.stringify(all));
  } catch {
    // Storage off: the count just stays.
  }
}
