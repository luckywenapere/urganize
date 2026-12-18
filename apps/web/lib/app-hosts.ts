// The product app's address. See docs/notes/2026-12-18-one-address.md.
//
// urganize.co is the one address for the site and the app (Oyin, 18 Dec 2026,
// #1615). This app answers it; what it has no page for is the marketing site
// (next.config.js). Links people hand to someone else (a team invite, a press
// kit, a profile) carry the same address: the separate go. share host is gone,
// and next.config.js still forwards go.urganize.co if it is ever pointed here.
//
// LEGACY_APP_HOSTS are the addresses the app used to live on. A browser on one
// that holds the sign-in hint cookie is still served the app so its session
// can be moved across (lib/legacy-host-handoff.ts), because a Supabase session
// is kept in localStorage, which is per origin; everyone else is redirected to
// the same path on urganize.co. studio.urganize.co was the app from 18 Dec
// 2026 (#1611). The older .app names are gone: urganize.app lapsed on 17 Dec
// 2026 and will not be renewed, so nothing here forwards from it.

export const APP_ORIGIN = 'https://urganize.co';
export const SHARE_ORIGIN = APP_ORIGIN;
export const LEGACY_APP_HOSTS: readonly string[] = ['studio.urganize.co'];

const PRODUCT_HOSTS = new Set(['urganize.co', 'www.urganize.co', 'go.urganize.co', ...LEGACY_APP_HOSTS]);

function hostOf(origin: string): string {
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * The origin a link meant for someone else should carry. On any production
 * product host that is urganize.co; anywhere else (localhost, a preview
 * deployment) the origin is kept, so a link made there still opens there.
 */
export function shareOrigin(origin: string): string {
  const clean = origin.trim().replace(/\/+$/, '');
  return PRODUCT_HOSTS.has(hostOf(clean)) ? SHARE_ORIGIN : clean;
}

/** shareOrigin() for the page the browser is on. Empty on the server. */
export function currentShareOrigin(): string {
  if (typeof window === 'undefined') return '';
  return shareOrigin(window.location.origin);
}

export function isLegacyAppHost(hostname: string): boolean {
  return LEGACY_APP_HOSTS.includes(hostname.trim().toLowerCase());
}
