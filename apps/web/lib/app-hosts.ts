// The product app's front doors. See
// docs/notes/2026-10-28-two-front-doors-my-and-go.md.
//
// studio.urganize.co is where the app lives. The whole site moved from the
// old .app domain to urganize.co on 18 Dec 2026 (#1611), after that domain
// lapsed. go.urganize.co is the name we put on links
// people hand to someone else (a team invite, a press kit, a profile). Since
// #1380 the app answers it itself (next.config.js): a source-link slug is one
// 307 to its tagged page, any other path is one 308 to the same path on
// studio.urganize.co. Vercel's domain setting must not redirect it first.
// LEGACY_APP_HOSTS are the old app addresses on the lapsed .app domain. They
// were not recreated on urganize.co (#1611), so today nothing reaches them and
// nothing depends on them. They stay listed only so that, if that domain is
// ever renewed and pointed here, a visitor is moved to studio.urganize.co,
// still signed in (lib/legacy-host-handoff.ts). If it is not renewed, delete
// the list and the hand-off together.
// music.urganize.co is the music side's own address (#1378, lib/music-host.ts).

export const APP_ORIGIN = 'https://studio.urganize.co';
export const SHARE_ORIGIN = 'https://go.urganize.co';
export const LEGACY_APP_HOSTS: readonly string[] = [
  'app.urganize.app',
  'my.urganize.app',
  'team.urganize.app',
];

const PRODUCT_HOSTS = new Set(['studio.urganize.co', 'go.urganize.co', ...LEGACY_APP_HOSTS]);

function hostOf(origin: string): string {
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * The origin a link meant for someone else should carry. On any production
 * product host that is go.urganize.co; anywhere else (localhost, a preview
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
