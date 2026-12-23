/**
 * "Not now" on the path's invite step (#1614): the Monday of the week it was
 * pressed, kept per person in this browser, the way dismissals already are.
 * buildRolloutPath reads it as `inviteSnoozedWeek`; the step comes back the
 * next week. The key carries the user id, so a second account on the same
 * browser never inherits it.
 */

import { readPersistedState, writePersistedState } from '@/lib/persisted-state';

const VERSION = 1;
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const isWeek = (value: unknown): value is string => typeof value === 'string' && YMD.test(value);

export function inviteSnoozeKey(userId: string): string {
  return userId ? `urganize.home.path-invite-snoozed.${userId}` : '';
}

export function readInviteSnooze(userId: string): string | null {
  return readPersistedState(inviteSnoozeKey(userId), VERSION, isWeek);
}

export function writeInviteSnooze(userId: string, weekStart: string): void {
  if (!isWeek(weekStart)) return;
  writePersistedState(inviteSnoozeKey(userId), VERSION, weekStart);
}

/**
 * Drops whose invite link was copied from the path's invite sheet. A copied
 * link has no row until someone joins, so the browser remembers it, per
 * person, and the invite step counts as done for that drop.
 */
const SHARED_VERSION = 1;
const isIdList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string');

export function inviteSharedKey(userId: string): string {
  return userId ? `urganize.home.path-invite-shared.${userId}` : '';
}

export function readInviteShared(userId: string): string[] {
  return readPersistedState(inviteSharedKey(userId), SHARED_VERSION, isIdList) ?? [];
}

export function markInviteShared(userId: string, releaseId: string): string[] {
  const next = [...new Set([...readInviteShared(userId), releaseId])].slice(-50);
  writePersistedState(inviteSharedKey(userId), SHARED_VERSION, next);
  return next;
}
