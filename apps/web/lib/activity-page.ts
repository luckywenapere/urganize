// Each activity has a page of its own (#1446, founder 2026-11-29: "make each
// task open its own page, just like the way Linear is"). Pure helpers for the
// route, the way back to the list, and the "7 / 63" stepper. No React, no
// storage access outside the two small guarded functions at the bottom.

/** The route every activity lives at: /dashboard/activities/<task id>. */
export const ACTIVITY_PAGE_PREFIX = '/dashboard/activities/';

/** Where the list remembers the page you came from, per tab. */
export const ACTIVITY_RETURN_KEY = 'urganize.activity.return';

/** Which activity page this tab opened from inside the app, if any. */
export const ACTIVITY_PUSHED_KEY = 'urganize.activity.pushed';

const ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;

export function activityPagePath(taskId: string): string {
  return `${ACTIVITY_PAGE_PREFIX}${encodeURIComponent(taskId)}`;
}

/** The task id an activity page path names, or null for any other path. */
export function parseActivityPageId(pathname: string | null | undefined): string | null {
  if (!pathname || !pathname.startsWith(ACTIVITY_PAGE_PREFIX)) return null;
  const rest = pathname.slice(ACTIVITY_PAGE_PREFIX.length).replace(/\/+$/, '');
  if (!rest || rest.includes('/')) return null;
  let id: string;
  try {
    id = decodeURIComponent(rest);
  } catch {
    return null;
  }
  return ID_PATTERN.test(id) ? id : null;
}

/**
 * The page to go back to when an activity page closes. A remembered in-app
 * page wins, as long as it is not itself an activity page (stepping between
 * activities must never make "back" mean "the previous activity"). Without
 * one, the activity's rollout; without that, Home.
 */
export function resolveActivityReturn(input: {
  remembered: string | null;
  releaseId: string | null | undefined;
}): string {
  const remembered = input.remembered;
  if (
    remembered &&
    remembered.startsWith('/') &&
    !remembered.startsWith('//') &&
    !remembered.startsWith('/\\') &&
    parseActivityPageId(remembered.split(/[?#]/)[0]) === null
  ) {
    return remembered;
  }
  if (input.releaseId) return `/dashboard?release=${encodeURIComponent(input.releaseId)}`;
  return '/dashboard';
}

type Steppable = {
  id: string;
  releaseId: string | null;
  dueDate: string | null;
  position: number;
  createdAt: string;
};

/**
 * The activities the stepper walks through: the open activity's rollout, in
 * the order a plan reads (by date, undated last, then by plan position).
 * Empty when the activity is not part of a rollout or not in the list.
 */
export function activityStepList<T extends Steppable>(tasks: readonly T[], current: Pick<Steppable, 'id' | 'releaseId'>): T[] {
  if (!current.releaseId) return [];
  const list = tasks.filter((task) => task.releaseId === current.releaseId);
  if (!list.some((task) => task.id === current.id)) return [];
  return [...list].sort((left, right) => {
    const l = left.dueDate ? left.dueDate.slice(0, 10) : null;
    const r = right.dueDate ? right.dueDate.slice(0, 10) : null;
    if (l !== r) {
      if (l === null) return 1;
      if (r === null) return -1;
      return l < r ? -1 : 1;
    }
    if (left.position !== right.position) return left.position - right.position;
    return left.createdAt.localeCompare(right.createdAt);
  });
}

export type ActivityStep = {
  /** 1-based place of the open activity. */
  position: number;
  total: number;
  previousId: string | null;
  nextId: string | null;
};

/** Where the open activity sits in its list. Null when there is nothing to step to. */
export function activityStep(list: readonly { id: string }[], currentId: string): ActivityStep | null {
  const index = list.findIndex((task) => task.id === currentId);
  if (index < 0 || list.length < 2) return null;
  return {
    position: index + 1,
    total: list.length,
    previousId: index > 0 ? list[index - 1].id : null,
    nextId: index < list.length - 1 ? list[index + 1].id : null,
  };
}

function session(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function readSessionValue(key: string): string | null {
  try {
    return session()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeSessionValue(key: string, value: string | null): void {
  try {
    const store = session();
    if (!store) return;
    if (value === null) store.removeItem(key);
    else store.setItem(key, value);
  } catch {
    // Private mode or a full store: the page still works, "back" just falls
    // back to the rollout.
  }
}
