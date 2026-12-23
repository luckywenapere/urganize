import { isWorkspacePath } from '@/lib/workspace-paths';
// The swipe navigation (URG-380, Oyin approved the mocks Oct 18, 2026).
//
// Two top tabs you swipe between since #1320, Home · Ask Chappi (the rollout
// chats are a page inside Ask Chappi) (Team moved
// into the avatar's account page Nov 1, 2026 and Sessions took its place, one
// per rollout, founder call), and one avatar menu for everything else. The bottom bar and the More sheet go away while it
// is on. On for everyone since v1.160.5; a person can opt out (see
// useSwipeNavStore).
//
// PURE. Everything here is maths and data the components read, so the rules
// that decide a gesture (direction lock, settle, rubber band) and the spring are
// unit tested without a DOM. The numbers are the approved motion spec in
// /workspace/work/nav-swipe-mocks/notes.md, copied, never re-tuned by eye.

import { URGANS_HREF, ARTISTS_HREF, TEAM_HREF, CATALOGUE_LABEL, CHAT_NAV_LABEL } from './shell-nav';
import { artistIdFromPath } from './artist-page';

export type SwipeTabKey = 'home' | 'artists' | 'team' | 'urgans' | 'sessions' | 'settings';

/** Which phone tab row a person sees (#1621): 'two' is today's Home and Ask
 *  Chappi; 'three' is Home, Artists and Team with the assistant only as the box
 *  at the bottom. Off ('two') unless the account asks for three. */
export type PhoneTabs = 'two' | 'three';

/** The Home tab's address in the three-tab row. /home is the artist list in
 *  the two-tab row; with three tabs it is Home and the list is /artistes. */
export const HOME_TAB_HREF = '/home';

/** The Artists tab's address in the three-tab row (the list's other address). */
export const ARTISTS_TAB_HREF = '/artistes';

/** The Settings page (Nov 2, 2026): the fourth page of the swipe row, after
 *  Rollouts, opened from your photo. It has no label in the tab row. */
export const SETTINGS_PAGE_HREF = '/account';

/** The Sessions tab: one session per rollout (Nov 2, 2026). */
export const SESSIONS_HREF = '/sessions';

export type SwipeTab = { key: SwipeTabKey; label: string; href: string };

// Two tabs, the same as the computer's top bar (#1320, Oyin: "reduce to 2 and
// change to ask chappi ... flow like the desktop"): Home and Ask Chappi. The
// rollout chats (the Rollouts tab from Nov 2, 2026) are now a page inside Ask
// Chappi, the way the computer keeps them in Ask Chappi's left column (#1218):
// the Rollouts button at the top of Ask Chappi opens them, and a swipe on from
// Ask Chappi reaches them too.
export const SWIPE_TABS: readonly SwipeTab[] = [
  // The same word as the classic menu (Home since Oct 30, 2026, #886, #892).
  { key: 'artists', label: CATALOGUE_LABEL, href: ARTISTS_HREF },
  { key: 'urgans', label: CHAT_NAV_LABEL, href: URGANS_HREF },
];

/** Every page of the swipe row: the two tabs, the rollout chats (inside Ask
 *  Chappi, no tab of their own; the key and address stay 'sessions'), then
 *  Settings. */
export const SWIPE_PAGES: readonly SwipeTab[] = [
  ...SWIPE_TABS,
  { key: 'sessions', label: 'Drop chats', href: SESSIONS_HREF },
  { key: 'settings', label: 'Settings', href: SETTINGS_PAGE_HREF },
];

/** The three-tab row (#1621, Oyin approved 18 Dec 2026): Home, Artists, Team.
 *  The assistant has no tab; the box at the bottom of every tab opens it. */
export const THREE_TABS: readonly SwipeTab[] = [
  { key: 'home', label: 'Home', href: HOME_TAB_HREF },
  { key: 'artists', label: 'Artists', href: ARTISTS_TAB_HREF },
  { key: 'team', label: 'Team', href: TEAM_HREF },
];

/** Every page of the three-tab row: the tabs, then the assistant, the rollout
 *  chats and Settings, which no finger reaches from the tabs. */
export const THREE_PAGES: readonly SwipeTab[] = [
  ...THREE_TABS,
  { key: 'urgans', label: 'Assistant', href: URGANS_HREF },
  { key: 'sessions', label: 'Drop chats', href: SESSIONS_HREF },
  { key: 'settings', label: 'Settings', href: SETTINGS_PAGE_HREF },
];

export function swipeTabsFor(layout: PhoneTabs = 'two'): readonly SwipeTab[] {
  return layout === 'three' ? THREE_TABS : SWIPE_TABS;
}

export function swipePagesFor(layout: PhoneTabs = 'two'): readonly SwipeTab[] {
  return layout === 'three' ? THREE_PAGES : SWIPE_PAGES;
}

/** The tab lit for a page: the rollout chats belong to Ask Chappi, Settings to
 *  no tab (the ring on your photo says where you are). In three tabs the
 *  assistant pages light nothing. */
export function swipeLitTab(key: SwipeTabKey, layout: PhoneTabs = 'two'): SwipeTabKey | null {
  if (layout === 'two' && key === 'sessions') return 'urgans';
  return swipeTabsFor(layout).some((tab) => tab.key === key) ? key : null;
}

/**
 * How many pages a finger can reach from `index`. Two tabs: Settings is entered
 * only by tapping your photo, never by swiping on from Rollouts; from Settings a
 * swipe slides out to Rollouts (founder, Nov 2, 2026). Three tabs: a finger
 * moves across the tabs only; from a page after them it can swipe back, never on.
 */
export function fingerReach(index: number, layout: PhoneTabs = 'two'): number {
  const count = swipePagesFor(layout).length;
  if (layout === 'three') {
    const tabs = THREE_TABS.length;
    return index < tabs ? tabs : Math.min(count, index + 1);
  }
  return index === count - 1 ? count : count - 1;
}

/** Where the underline sits for the pager's progress (in pages): it follows
 *  the swipe across the tabs, holds under Ask Chappi on the rollout chats, and
 *  fades out on the way to Settings. */
export function swipeUnderline(progress: number, layout: PhoneTabs = 'two'): { tab: number; opacity: number } {
  const last = swipeTabsFor(layout).length - 1;
  // Three tabs: it fades on the way past Team, since no page after it has a tab.
  const settings = layout === 'three' ? last + 1 : SWIPE_PAGES.findIndex((page) => page.key === 'settings');
  return {
    tab: Math.max(0, Math.min(last, progress)),
    opacity: Math.max(0, Math.min(1, settings - progress)),
  };
}

/** The user_metadata key a person's own choice is kept in (false = classic). */
export const SWIPE_NAV_METADATA_KEY = 'swipe_nav';

/** ?nav=swipe turns it on for the signed-in person, ?nav=classic turns it off. */
export const SWIPE_NAV_QUERY_KEY = 'nav';

/**
 * On for everyone by default (Oyin, Oct 19, 2026). A person whose account
 * carries swipe_nav: false (what ?nav=classic writes) keeps the classic nav.
 * The build flag NEXT_PUBLIC_FEATURE_SWIPE_NAV='false' is the kill switch: off
 * for everyone, whatever the account says.
 */
export function resolveSwipeNav(input: { allOff?: boolean; metadata: Record<string, unknown> | null | undefined }): boolean {
  if (input.allOff) return false;
  const value = input.metadata?.[SWIPE_NAV_METADATA_KEY];
  return !(value === false || value === 'false');
}

// ── The chat box with three tabs (step 2, #1621) ────────────────────────────
// No assistant tab: the box at the bottom of every tab opens it, full screen,
// with a close button back to the tab you came from (mock screen 4).

/** Tapping the box on a tab opens the assistant (three tabs only). */
export function chatBoxOpensAssistant(key: SwipeTabKey, layout: PhoneTabs = 'two'): boolean {
  return layout === 'three' && THREE_TABS.some((tab) => tab.key === key);
}

/** The box's words on a tab; null keeps its usual words. */
export function chatBoxPlaceholder(key: SwipeTabKey, layout: PhoneTabs = 'two'): string | null {
  return chatBoxOpensAssistant(key, layout) ? 'Ask your assistant' : null;
}

/** The header drawn instead of the tabs on the assistant's own pages: the
 *  assistant closes down to a tab; the rollout chats go back to it. */
export function assistantHeaderFor(
  key: SwipeTabKey,
  layout: PhoneTabs = 'two'
): { title: string; back: SwipeTabKey | null } | null {
  if (layout !== 'three') return null;
  if (key === 'urgans') return { title: 'Assistant', back: null };
  if (key === 'sessions') return { title: 'Drop chats', back: 'urgans' };
  return null;
}

/** Where closing the assistant goes: the tab it was opened from, else Home. */
export function chatCloseTarget(lastTab: SwipeTabKey | null | undefined): SwipeTabKey {
  return lastTab && THREE_TABS.some((tab) => tab.key === lastTab) ? lastTab : 'home';
}

/** The user_metadata key for the phone tab row ('three' turns on three tabs). */
export const PHONE_TABS_METADATA_KEY = 'phone_tabs';

/** ?tabs=three turns three tabs on for the signed-in person, ?tabs=two off. */
export const PHONE_TABS_QUERY_KEY = 'tabs';

/**
 * Three tabs for everyone (on 22 Dec 2026); an account that set ?tabs=two keeps two. The
 * build flag NEXT_PUBLIC_FEATURE_PHONE_THREE_TABS='false' is the kill switch.
 */
export function resolvePhoneTabs(input: { allOff?: boolean; metadata: Record<string, unknown> | null | undefined }): PhoneTabs {
  if (input.allOff) return 'two';
  // On for everyone since 22 Dec 2026 (Oyin, #1621); ?tabs=two keeps an
  // account on the old two tabs.
  return input.metadata?.[PHONE_TABS_METADATA_KEY] === 'two' ? 'two' : 'three';
}

/** What a ?tabs= value asks for. */
export function readPhoneTabsQuery(value: string | null | undefined): PhoneTabs | null {
  return value === 'three' || value === 'two' ? value : null;
}

/**
 * Phone-width screens only: below Tailwind's lg breakpoint (1024px). Desktop
 * and anything lg and up keeps the classic sidebar shell whatever the account
 * says (v1.160.5 turned swipe on for everyone without this, and desktops lost
 * their sidebar).
 */
export const SWIPE_NAV_MAX_WIDTH_PX = 1023;
export const SWIPE_NAV_MEDIA_QUERY = `(max-width: ${SWIPE_NAV_MAX_WIDTH_PX}px)`;

/**
 * Whether this screen draws the swipe shell. Needs the account's answer to be
 * on AND a phone-width viewport. An unknown viewport (server render, hydration,
 * no matchMedia) is classic, so a desktop never flashes the swipe shell.
 */
export function shouldShowSwipeNav(input: { enabled: boolean | null; phoneWidth: boolean | null }): boolean {
  return input.enabled === true && input.phoneWidth === true;
}

/** What a ?nav= value asks for: true (on), false (off), or null (nothing). */
export function readSwipeNavQuery(value: string | null | undefined): boolean | null {
  if (value === 'swipe') return true;
  if (value === 'classic') return false;
  return null;
}

/** The query string of the page, or anything with a `get` (URLSearchParams,
 *  Next's ReadonlyURLSearchParams). */
type SearchLike = string | { get: (name: string) => string | null } | null | undefined;

/** True when the address opens a rollout: /home?release=<id>. Since
 *  Oct 30, 2026 /home alone is the artist list, so the path cannot tell
 *  the two apart; the query does. */
export function opensRollout(search: SearchLike): boolean {
  if (!search) return false;
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  return Boolean(params.get('release'));
}

/** Which tab a path is, or null for a pushed screen (a rollout, settings…).
 *  Pass the query too: /home is the Artists tab, but /home?release=
 *  is a rollout pushed over it. */
export function swipeTabForPath(
  pathname: string | null | undefined,
  search?: SearchLike,
  layout: PhoneTabs = 'two'
): SwipeTabKey | null {
  if (!pathname) return null;
  const path = pathname.replace(/\/+$/, '') || '/';
  // A rollout still opens over /home (?release=), as a pushed page.
  if (layout === 'three' && path === HOME_TAB_HREF) return opensRollout(search) ? null : 'home';
  if (layout === 'three' && path === TEAM_HREF) return 'team';
  if (path === ARTISTS_HREF) return opensRollout(search) ? null : 'artists';
  // The old address still shows the list (for Android apps built before the move).
  if (path === '/artistes') return 'artists';
  if (path === URGANS_HREF) return 'urgans';
  if (path === SESSIONS_HREF) return 'sessions';
  if (path === SETTINGS_PAGE_HREF) return 'settings';
  return null;
}

/**
 * The tab a pushed screen belongs to, so its top bar lights the right word.
 * Artists covers the catalogue (rollouts, an artist's page); everything else
 * (settings, relationships, opportunities) lights nothing.
 */
export function swipeAreaForPath(
  pathname: string | null | undefined,
  search?: SearchLike,
  layout: PhoneTabs = 'two'
): SwipeTabKey | null {
  const tab = swipeTabForPath(pathname, search, layout);
  if (tab) return tab;
  if (!pathname) return null;
  if (
    pathname === '/home' ||
    pathname.startsWith('/drops') ||
    pathname.startsWith('/artistes') ||
    artistIdFromPath(pathname) !== null ||
    pathname.startsWith('/distro')
  ) {
    return 'artists';
  }
  if (pathname.startsWith('/chappi')) return 'urgans';
  return null;
}

/**
 * Pushed pages that open from the avatar menu with no way back of their own
 * (the Directory first). The swipe top bar draws a back arrow on exactly these,
 * so a page opts in by being listed here. Other pushed pages (a rollout, an
 * artist, a person, credits, notes) already carry their own back control.
 */
export const SWIPE_BACK_PATHS: readonly string[] = [
  '/plug',
  '/relationships',
  '/opportunities',
  '/press-kits',
  // Team left the tabs for the account page (Nov 1, 2026), so it is a pushed page.
  TEAM_HREF,
];

/** Where the back arrow goes when there is no earlier in-app page, or null for no arrow. */
export function swipeBackFor(pathname: string | null | undefined, layout: PhoneTabs = 'two'): { href: string } | null {
  if (!pathname) return null;
  const path = pathname.replace(/\/+$/, '') || '/';
  // Team is a tab in the three-tab row, so it needs no back arrow there.
  if (layout === 'three' && path === TEAM_HREF) return null;
  return SWIPE_BACK_PATHS.includes(path) ? { href: ARTISTS_HREF } : null;
}

/** An earlier in-app page is a fine place to go back to only when it is inside the app. */
export function swipeBackTarget(previous: string | null, current: string, fallback: string): string {
  if (previous && isWorkspacePath(previous) && previous.split('?')[0] !== current) return previous;
  return fallback;
}

/**
 * What the top bar's Back arrow does. With an earlier in-app page this tab came
 * from, it goes BACK in history (so the browser's own Back is never one step
 * behind it and the two cannot ping-pong: a push would leave the page it just
 * left as the next Back). With none (a deep link, a fresh tab) it REPLACES the
 * page with the fallback, so Back from the fallback leaves rather than returning.
 */
export function swipeBackAction(
  previous: string | null,
  current: string,
  fallback: string,
  historyLength: number
): { kind: 'history' } | { kind: 'replace'; href: string } {
  const hasEarlierPage = previous !== null && swipeBackTarget(previous, current, '') !== '';
  if (hasEarlierPage && historyLength > 1) return { kind: 'history' };
  return { kind: 'replace', href: fallback };
}

/** The browser tab title for a swipe tab, in the same shape the pages' own metadata gives. */
export function swipeDocumentTitle(key: SwipeTabKey, layout: PhoneTabs = 'two'): string {
  // The Artists page keeps its own name in the browser tab; the menu word is Home.
  if (key === 'artists') return 'Artists | Urganize';
  const tab = swipePagesFor(layout).find((entry) => entry.key === key);
  return `${tab ? tab.label : 'Artists'} | Urganize`;
}

export function swipeTabIndex(key: SwipeTabKey, layout: PhoneTabs = 'two'): number {
  return swipePagesFor(layout).findIndex((tab) => tab.key === key);
}

// ── Gestures ────────────────────────────────────────────────────────────────

/** Travel before the axis is picked, in px. */
export const DIRECTION_LOCK_PX = 10;
/** Horizontal wins only when |dx| beats |dy| by this much. */
export const HORIZONTAL_BIAS = 1.2;
/** Release past this share of the width goes to the next page. */
export const SETTLE_DISTANCE = 0.5;
/** Or a flick faster than this, in px per second. */
export const SETTLE_VELOCITY = 500;
/** How far you can pull past Artists or past Team, in px. */
export const RUBBER_BAND_PX = 24;

export type GestureAxis = 'undecided' | 'horizontal' | 'vertical';

/** After 10px of travel, pick the axis once; it holds until the finger lifts. */
export function lockDirection(dx: number, dy: number): GestureAxis {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (Math.hypot(ax, ay) < DIRECTION_LOCK_PX) return 'undecided';
  return ax > HORIZONTAL_BIAS * ay ? 'horizontal' : 'vertical';
}

/**
 * The finger's drag, in px, after the edges are applied: past the first or the
 * last page it gives way and stops at 24px.
 */
export function clampDrag(dx: number, index: number, count: number): number {
  const atStart = index <= 0 && dx > 0;
  const atEnd = index >= count - 1 && dx < 0;
  if (!atStart && !atEnd) return dx;
  const sign = dx > 0 ? 1 : -1;
  const pulled = Math.abs(dx);
  // A soft give: half the travel, never more than the band.
  return sign * Math.min(RUBBER_BAND_PX, pulled * 0.5);
}

/** Where a released drag settles: the next page, the previous one, or back. */
export function settleIndex(input: {
  index: number;
  count: number;
  dx: number;
  width: number;
  velocity: number;
}): number {
  const { index, count, dx, width, velocity } = input;
  const share = width > 0 ? -dx / width : 0;
  let target = index;
  if (share > SETTLE_DISTANCE || velocity < -SETTLE_VELOCITY) target = index + 1;
  else if (share < -SETTLE_DISTANCE || velocity > SETTLE_VELOCITY) target = index - 1;
  return Math.max(0, Math.min(count - 1, target));
}

// ── The one spring ──────────────────────────────────────────────────────────

/** One spring drives the pages, the indicator and the card. ≈350ms, no overshoot. */
export const SPRING = { stiffness: 380, damping: 34, mass: 1 } as const;

export type SpringState = { position: number; velocity: number };

/**
 * One step of the spring toward `target`, semi-implicit Euler. `position` and
 * `velocity` are in whatever unit the caller animates (pages, here), velocity
 * per second. Small steps (<= 1/60s) keep it stable.
 */
export function springStep(state: SpringState, target: number, dt: number): SpringState {
  const { stiffness, damping, mass } = SPRING;
  const force = -stiffness * (state.position - target) - damping * state.velocity;
  const velocity = state.velocity + (force / mass) * dt;
  const position = state.position + velocity * dt;
  return { position, velocity };
}

/** Close enough to stop: within a thousandth of a page and nearly still. */
export function springAtRest(state: SpringState, target: number): boolean {
  return Math.abs(state.position - target) < 0.001 && Math.abs(state.velocity) < 0.01;
}

/** The indicator between two tabs: x and width lerp with the pages. */
export function lerpIndicator(
  rects: readonly { left: number; width: number }[],
  progress: number
): { left: number; width: number } {
  if (rects.length === 0) return { left: 0, width: 0 };
  const clamped = Math.max(0, Math.min(rects.length - 1, progress));
  const i = Math.floor(clamped);
  const j = Math.min(i + 1, rects.length - 1);
  const f = clamped - i;
  return {
    left: rects[i].left + (rects[j].left - rects[i].left) * f,
    width: rects[i].width + (rects[j].width - rects[i].width) * f,
  };
}

// ── Deep links inside UrgAns ────────────────────────────────────────────────

export type UrgansLink = { session: string | null; message: string | null; fromCard: string | null };

/** /chappi?s=<chat>, ?m=<message> and ?from=card:<id>. */
export function readUrgansLink(search: string | URLSearchParams | null | undefined): UrgansLink {
  const params = typeof search === 'string' || !search ? new URLSearchParams(search ?? '') : search;
  const from = params.get('from');
  return {
    session: params.get('s') || null,
    message: params.get('m') || null,
    fromCard: from && from.startsWith('card:') ? from.slice('card:'.length) || null : null,
  };
}

/** The short role line under the name in the avatar menu. */
export function describeRole(role: string | null | undefined): string | null {
  const value = String(role || '').trim().toLowerCase();
  if (!value) return null;
  if (value === 'artist-manager' || value === 'manager') return 'Manager';
  if (value === 'artist') return 'Artist';
  if (value === 'label') return 'Label';
  if (value === 'curator') return 'Curator';
  return null;
}

/** Up to two initials from a name, for the avatar. */
export function initialsFor(name: string | null | undefined): string {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '·';
  const first = words[0][0] ?? '';
  const last = words.length > 1 ? words[words.length - 1][0] ?? '' : words[0][1] ?? '';
  return (first + last).toUpperCase();
}

/** Whether the phone Artists list opens with the ask card (#1339). With three
 *  tabs (#1621 step 5) the box at the bottom of every tab does that job, so
 *  the tab opens on the next drop instead. */
export function artistsTabAsksFirst(input: { layout: PhoneTabs; chappiOn: boolean; artistCount: number }): boolean {
  return input.layout === 'two' && input.chappiOn && input.artistCount > 0;
}
