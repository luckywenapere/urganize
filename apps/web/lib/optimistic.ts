/**
 * Optimistic list and row helpers (#1514). A save shows on screen first and
 * the server's answer settles it afterwards; when the server says no, these
 * put the screen back the way it was without stepping on anything newer.
 *
 * Every function here is pure. The stores and components own the state and
 * the request; these only decide what the next list or row looks like.
 */

let tempCounter = 0;

/** A stand-in id for a row the server has not answered for yet. */
export function makeTempId(prefix: string, now: number = Date.now()): string {
  tempCounter += 1;
  return `${prefix}-${now}-${tempCounter}`;
}

/** True for an id made by `makeTempId` with this prefix. */
export function isTempId(id: string, prefix: string): boolean {
  return id.startsWith(`${prefix}-`);
}


/**
 * Swap a stand-in row for the server's row, in place. If the server row is
 * already in the list (a reload landed first) the stand-in is simply dropped,
 * so the row is never shown twice. If the stand-in is gone (the list was
 * replaced meanwhile) the list is left alone: whatever replaced it is newer.
 */
export function swapTempRow<T extends object>(list: readonly T[], tempId: string, row: T, key: keyof T & string = 'id' as keyof T & string): T[] {
  const realId = row[key];
  const tempIndex = list.findIndex((item) => item[key] === tempId);
  if (tempIndex === -1) return [...list];
  if (list.some((item) => item[key] === realId)) {
    return list.filter((item) => item[key] !== tempId);
  }
  const next = [...list];
  next[tempIndex] = row;
  return next;
}

/** Drop one row by id. */
export function removeRow<T extends object>(list: readonly T[], id: string, key: keyof T & string = 'id' as keyof T & string): T[] {
  return list.filter((item) => item[key] !== id);
}

/** Take a row out and remember where it was, so a failed delete can put it back. */
export function takeRow<T extends object>(
  list: readonly T[],
  id: string,
  key: keyof T & string = 'id' as keyof T & string
): { list: T[]; removed: T | null; index: number } {
  const index = list.findIndex((item) => item[key] === id);
  if (index === -1) return { list: [...list], removed: null, index: -1 };
  return { list: list.filter((_, i) => i !== index), removed: list[index], index };
}

/**
 * Put a row back at its old position after a failed delete. A row with the
 * same id already in the list (a reload brought it back) wins, so it is never
 * doubled. The index is clamped, since the list may have shrunk meanwhile.
 */
export function restoreRow<T extends object>(list: readonly T[], row: T, index: number, key: keyof T & string = 'id' as keyof T & string): T[] {
  if (list.some((item) => item[key] === row[key])) return [...list];
  const at = Math.max(0, Math.min(index, list.length));
  return [...list.slice(0, at), row, ...list.slice(at)];
}

/**
 * Undo one optimistic edit on a row. Only the fields that edit changed are
 * put back, and only where they still hold the value that edit wrote: if a
 * newer edit has since moved a field, the newer value stays. That is what
 * lets two edits be in flight at once and a late failure of the first never
 * wipe the second.
 */
export function revertFields<T extends object>(current: T, previous: Partial<T>, applied: Partial<T>): T {
  let changed = false;
  const next = { ...current };
  for (const key of Object.keys(applied) as Array<keyof T>) {
    if (!sameValue(current[key], applied[key])) continue;
    next[key] = previous[key] as T[keyof T];
    changed = true;
  }
  return changed ? next : current;
}

/** The values a set of fields hold right now, to restore them later. */
export function pickFields<T extends object>(row: T, fields: Partial<T>): Partial<T> {
  const picked: Partial<T> = {};
  for (const key of Object.keys(fields) as Array<keyof T>) picked[key] = row[key];
  return picked;
}

function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  // Arrays and plain objects (tags, an assignee) compare by content, since
  // the optimistic write and the current value are different references.
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch {
      return false;
    }
  }
  return false;
}

/** Plain copy for a failed save, shared by every optimistic surface. */
export const OPTIMISTIC_SAVE_FAILED = "Couldn't save that. Try again.";
