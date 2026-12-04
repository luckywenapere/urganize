/**
 * Was this item just added in this session? (#1514)
 *
 * A new activity or note slides into its list. Rows already there when a list
 * first loads must not, or 64 rows fade in on every visit.
 *
 * Decided from the item's own createdAt rather than from a set the create
 * paths fill in. Activities are created in several places (the quick create,
 * the store, offline placeholders, plan building) and an optimistic row swaps
 * its temporary id for the real one, so an id list would need every path to
 * remember to mark it. createdAt is on every row already. An optimistic row
 * carries the browser's own clock, so it is exact; a row from the server can
 * be off by the device's clock drift, and then it simply does not animate,
 * which is harmless.
 */

/** How long after creation a row still counts as new. */
export const RECENT_ITEM_WINDOW_MS = 6000;

/** A server clock slightly ahead of the device's must not rule a row out. */
const FUTURE_TOLERANCE_MS = 2000;

export function isRecentlyCreated(
  createdAt: string | null | undefined,
  now: number = Date.now(),
  windowMs: number = RECENT_ITEM_WINDOW_MS,
): boolean {
  if (!createdAt) return false;
  const created = Date.parse(createdAt);
  if (!Number.isFinite(created)) return false;
  const age = now - created;
  return age >= -FUTURE_TOLERANCE_MS && age <= windowMs;
}

/** Class for a row's first render. Empty for anything that was already there. */
export function recentItemEnterClass(createdAt: string | null | undefined, now?: number): string {
  return isRecentlyCreated(createdAt, now) ? 'item-enter' : '';
}
