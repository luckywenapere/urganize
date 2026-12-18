import { DASHBOARD_SECTIONS } from './artist-page';

/**
 * Which addresses are the signed-in workspace (18 Dec 2026, #1615).
 *
 * The workspace used to be everything under /dashboard, so "is this an app
 * page?" was one startsWith. Its pages now sit at the top of the address
 * (/home, /artistes, /drops ...), next to public pages (/k, /p, /pitch) and,
 * on urganize.co, the marketing site. This is the one list of them: every
 * folder under app/(workspace), held to disk by lib/dashboard-sections.test.ts.
 * public/sw-offline.js and the early script in lib/cold-load.ts repeat it and
 * lib/workspace-paths.test.ts keeps the copies equal.
 */
export const WORKSPACE_SEGMENTS: readonly string[] = DASHBOARD_SECTIONS.filter((name) => name !== 'press-kits');

/** A regular expression source matching any workspace page, for inline scripts. */
export const WORKSPACE_PATH_PATTERN = `^/(${WORKSPACE_SEGMENTS.join('|')})(/|$)`;

const WORKSPACE_PATH = new RegExp(WORKSPACE_PATH_PATTERN);

/** True on a workspace page (the old "pathname starts with /dashboard"). */
export function isWorkspacePath(pathname: string | null | undefined): boolean {
  return WORKSPACE_PATH.test((pathname || '').split(/[?#]/)[0]);
}
