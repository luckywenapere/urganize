'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { isEditableElement } from './editable-element';
import { installFocusInPlace, isIosTouch, showsAddressPill } from './focus-in-place';
import {
  addressStripPx,
  expectedHeight,
  forgetRememberedHeight,
  readRememberedHeight,
  writeRememberedHeight,
} from './keyboard-memory';

export { isEditableElement };

/**
 * On-screen-keyboard state, measured once for the whole app.
 *
 * Two platforms, two signals, and BOTH are needed — this is the reason the
 * module exists rather than each surface rolling its own check:
 *
 *  - Android Chrome honours `interactiveWidget: 'resizes-content'` (set in
 *    app/layout.tsx), so opening the keyboard SHRINKS the layout viewport.
 *    `100dvh` shrinks with it and the only signal available is "the viewport
 *    got materially shorter than it was" — hence the baseline comparison.
 *  - iOS Safari ignores that hint entirely: the layout viewport keeps its
 *    full height and the keyboard simply COVERS the bottom of it. `100dvh`
 *    does not move, so a bottom-pinned composer ends up floating above a
 *    band of dead space with the keyboard beneath it. The signal there is
 *    the gap between the layout viewport and the visual viewport.
 *
 * `viewportHeightPx` is the visual viewport's height — the region the user
 * can actually see. Surfaces that lock themselves to the viewport read it
 * (via the `--app-viewport-height` custom property KeyboardViewportBridge
 * publishes) INSTEAD of doing arithmetic against `100dvh`, because on iOS
 * those two numbers disagree by exactly the keyboard.
 */
export type KeyboardViewportState = {
  /** True while the keyboard covers enough of the screen to matter. */
  open: boolean;
  /** Visual viewport height in px — 0 before the first client measurement. */
  viewportHeightPx: number;
  /**
   * How much of the LAYOUT viewport's bottom is not visible, in px. ~0 on
   * Android (the layout viewport shrinks instead); on iOS it is the keyboard
   * minus however far the page has already been panned. This is what a
   * `position: fixed; bottom: 0` surface has to be lifted by, since `fixed`
   * anchors to the layout viewport, not to what the user can see.
   */
  insetPx: number;
  /**
   * How far the visible region has been panned down the layout viewport, in
   * px. Non-zero only on iOS, and only when it could not scroll the document
   * far enough to reveal the focused field. A `position: fixed` box has to
   * add this to its `top` or it renders above the visible region entirely.
   */
  offsetTopPx: number;
};

// How far the viewport has to shrink before we call it "the keyboard is
// open" rather than a rotation or a browser chrome change. 150px comfortably
// clears both without needing a device/UA check. (Carried over verbatim from
// MobileNavBar's original local hook, which this module replaces.)
const KEYBOARD_SHRINK_THRESHOLD_PX = 150;

// The iOS signal: how much of the layout viewport the visual viewport no
// longer covers. Browser chrome never accounts for this much, so anything
// past it is a keyboard.
const KEYBOARD_OVERLAP_THRESHOLD_PX = 120;

const INITIAL_STATE: KeyboardViewportState = {
  open: false,
  viewportHeightPx: 0,
  insetPx: 0,
  offsetTopPx: 0,
};

// Snapshot identity must be stable between reads or useSyncExternalStore
// loops — a new object is minted only when a value actually changed.
let snapshot: KeyboardViewportState = INITIAL_STATE;
const listeners = new Set<() => void>();
let baselineHeight = 0;
let baselineWidth = 0;
let listening = false;
let uninstallFocus: () => void = () => undefined;

function readViewportHeight(): number {
  return Math.round(window.visualViewport?.height ?? window.innerHeight);
}

function readLayoutHeight(): number {
  return document.documentElement.clientHeight || window.innerHeight;
}

/**
 * Whether an on-screen keyboard is possible at all right now. Two things rule it
 * out, and both used to be read as a keyboard:
 *
 *  - No touch screen. A computer with a mouse or trackpad has no on-screen
 *    keyboard, but its visible area can still differ from the layout viewport
 *    (a zoomed page, a resized window). That was read as a keyboard, and the
 *    app's fixed frame, top bar included, was pushed down the screen with a
 *    blank band above it.
 *  - A pinched-in page. Pinch-zoom shrinks and pans the visible area, which
 *    looks exactly like a keyboard covering the bottom.
 *
 * Takes plain values so it is testable without a browser.
 */
export function keyboardCanExist(env: { coarsePointer: boolean; scale: number }): boolean {
  return env.coarsePointer && Math.abs(env.scale - 1) <= 0.02;
}

function readKeyboardEnvironment(): { coarsePointer: boolean; scale: number } {
  return {
    coarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
    scale: window.visualViewport?.scale ?? 1,
  };
}

function measure(): KeyboardViewportState {
  const viewport = window.visualViewport;
  const width = window.innerWidth;
  const height = readViewportHeight();
  const offsetTop = viewport ? Math.max(0, Math.round(viewport.offsetTop)) : 0;

  if (!keyboardCanExist(readKeyboardEnvironment())) {
    // Keep the baselines current so the moment a real keyboard is possible
    // again (the page is un-pinched) it is compared against the right height.
    baselineWidth = width;
    baselineHeight = height;
    return { open: false, viewportHeightPx: height, insetPx: 0, offsetTopPx: 0 };
  }

  if (width !== baselineWidth) {
    // Orientation or window resize, not a keyboard — re-baseline instead of
    // reading it as a shrink.
    baselineWidth = width;
    baselineHeight = height;
    return { open: false, viewportHeightPx: height, insetPx: 0, offsetTopPx: 0 };
  }
  const editing = isEditableElement(document.activeElement as HTMLElement | null);
  // The viewport only ever grows back to (or past) its resting height when
  // nothing is covering it, so the tallest height seen is the baseline. With
  // no field focused there is no keyboard, so whatever the height is now IS
  // the resting height: this also re-baselines after Safari's toolbar slides
  // away and back, which used to read as a keyboard that never closed.
  if (!editing || height > baselineHeight) baselineHeight = height;

  // DETECTION IS SCROLL-INDEPENDENT ON PURPOSE. It compares heights only —
  // never `offsetTop`. When iOS cannot scroll the document far enough to
  // reveal the focused field it PANS the visual viewport instead, and an
  // offset-adjusted overlap collapses to ~0 at full pan. Reading that as
  // "keyboard closed" made the column snap back to full height, which
  // re-hid the field, which made iOS pan again — an oscillation that showed
  // up as MORE dead space, not less. Heights don't move when the page pans.
  const shrank = baselineHeight - height > KEYBOARD_SHRINK_THRESHOLD_PX;
  const covered = readLayoutHeight() - height > KEYBOARD_OVERLAP_THRESHOLD_PX;
  const open = (shrank || covered) && editing;
  if (!open) return { open, viewportHeightPx: height, insetPx: 0, offsetTopPx: 0 };

  // Both of these DO account for the pan — they are screen coordinates for a
  // `position: fixed` box, which anchors to the layout viewport.
  const inset = Math.max(0, readLayoutHeight() - height - offsetTop);
  return { open, viewportHeightPx: height, insetPx: inset, offsetTopPx: offsetTop };
}

/**
 * The phone layouts that are one fixed, viewport-sized frame with nothing in
 * the document to scroll (the swipe navigation's Home / Ask Chappi tabs:
 * SwipeFrame sets `data-swipe-nav="tab"`). Only these are LOCKED while the
 * keyboard is up. On every other page the document is long and has to keep
 * scrolling normally.
 */
function isLockedLayout(): boolean {
  return document.documentElement.dataset.swipeNav === 'tab';
}

/**
 * iOS's answer to a focused field near the bottom of the screen is to scroll
 * the document, and when that is not enough, to PAN the visible region down
 * the layout viewport. On a locked layout neither move is wanted: the frame is
 * already sized to the visible region and the box already sits on the
 * keyboard. Any pan left in place shows up as a gap between the box and the
 * keyboard (Nov 22, 2026 report, #1374: a third of the screen) and as a page
 * that can be dragged. So it is put straight back. On iOS `scrollTo` moves the
 * visible region too, which is why one call undoes both.
 */
function undoPan() {
  const pan = {
    locked: isLockedLayout(),
    scrollX: window.scrollX,
    scrollY: window.scrollY,
    offsetTop: window.visualViewport?.offsetTop ?? 0,
  };
  if (pageIsPanned(pan)) window.scrollTo(0, 0);
}

/**
 * Whether a locked layout has been scrolled or panned off its resting place.
 * Half a pixel of offset is rounding, not a pan. Plain values, so it is
 * testable without a browser.
 */
export function pageIsPanned(pan: { locked: boolean; scrollX: number; scrollY: number; offsetTop: number }): boolean {
  if (!pan.locked) return false;
  return pan.scrollY !== 0 || pan.scrollX !== 0 || pan.offsetTop > 0.5;
}

/**
 * The one writer of the keyboard state to `<html>` (data-keyboard-open and
 * the three custom properties; KeyboardViewportBridge says what each is for).
 * It runs in the animation frame of the viewport event, never a React render
 * later: that lag showed the box in its old place while the keyboard was
 * already up. `--app-address-strip` is the part of the visible height that is
 * under Safari's address pill (lib/keyboard-memory.ts). Every value is REMOVED
 * on close, so the keyboard-closed page renders exactly as if this never ran.
 */
function writeRoot(state: KeyboardViewportState) {
  if (!(state.open && state.viewportHeightPx > 0)) {
    clearRoot();
    return;
  }
  const root = document.documentElement;
  root.dataset.keyboardOpen = 'true';
  if (addressPillShows()) root.dataset.addressPill = 'true';
  root.style.setProperty('--app-address-strip', `${stripFor(state.viewportHeightPx)}px`);
  root.style.setProperty('--app-viewport-height', `${state.viewportHeightPx}px`);
  root.style.setProperty('--app-keyboard-inset', `${state.insetPx}px`);
  root.style.setProperty('--app-visual-top', `${state.offsetTopPx}px`);
}

/** Safari's floating address pill is over the page while the keyboard is up. */
function addressPillShows(): boolean {
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;
  return showsAddressPill({ userAgent: navigator.userAgent, standalone });
}

function stripFor(height: number): number {
  return addressStripPx({ height, screenHeight: window.screen.height, pill: addressPillShows() });
}

/** The assistant's box, the one surface that moves together with the keyboard. */
function inAssistantBox(element: Element | null): boolean {
  return Boolean(element?.closest('.swipe-dock'));
}

/**
 * While this is set, globals.css glides the box and the chat instead of placing
 * them. Only for a moment around the keyboard moving on iOS, so nothing else
 * that changes their size (a rotation, a banner) is ever animated.
 */
const GLIDE_WINDOW_MS = 450;
let glideTimer = 0;
function startGlide() {
  document.documentElement.dataset.keyboardMoving = 'true';
  window.clearTimeout(glideTimer);
  glideTimer = window.setTimeout(endGlide, GLIDE_WINDOW_MS);
}
function endGlide() {
  window.clearTimeout(glideTimer);
  delete document.documentElement.dataset.keyboardMoving;
}

/**
 * The keyboard we expect after a tap on the assistant's box, used until iOS
 * gives the real reading. If none comes (a keyboard is plugged in), it runs out
 * and the box goes back down.
 */
const EXPECT_MS = 700;
let expected: { state: KeyboardViewportState; until: number } | null = null;
function expectKeyboard() {
  if (snapshot.open || !keyboardCanExist(readKeyboardEnvironment())) return;
  const layoutHeight = readLayoutHeight();
  const height = expectedHeight({ remembered: readRememberedHeight(window.innerWidth), layoutHeight });
  if (height === null) return;
  expected = {
    state: { open: true, viewportHeightPx: height, insetPx: layoutHeight - height, offsetTopPx: 0 },
    until: performance.now() + EXPECT_MS,
  };
}

/** The real reading, or the expected one while the keyboard is still on its way. */
function read(): KeyboardViewportState {
  const measured = measure();
  if (!expected) return measured;
  // A height above the expected one is a keyboard still halfway up: following
  // it would send the box back down.
  const arriving = !measured.open || measured.viewportHeightPx > expected.state.viewportHeightPx;
  const waiting = arriving && inAssistantBox(document.activeElement) && performance.now() < expected.until;
  if (waiting) return expected.state;
  expected = null;
  return measured;
}

function clearRoot() {
  const root = document.documentElement;
  delete root.dataset.keyboardOpen;
  delete root.dataset.addressPill;
  root.style.removeProperty('--app-address-strip');
  root.style.removeProperty('--app-viewport-height');
  root.style.removeProperty('--app-keyboard-inset');
  root.style.removeProperty('--app-visual-top');
}

/**
 * Whether the field being typed in should be scrolled into view inside its
 * sheet now (#1662). Only while the keyboard is up, only for a field inside a
 * dialog (the sheet the globals.css rule shrinks to the visible region) or a
 * phone tab's page (the frame shrinks the same way), and
 * only once per field and visible height, so it never fights a person
 * scrolling the sheet while they type. Plain values, testable without a DOM.
 */
export function shouldRevealField(input: {
  open: boolean;
  editable: boolean;
  inDialog: boolean;
  sameField: boolean;
  sameHeight: boolean;
}): boolean {
  if (!input.open || !input.editable || !input.inDialog) return false;
  return !(input.sameField && input.sameHeight);
}

let revealedField: Element | null = null;
let revealedHeight = 0;
function revealFocusedField() {
  const field = document.activeElement as HTMLElement | null;
  const editable = isEditableElement(field);
  const inDialog = Boolean(field?.closest('[aria-modal="true"], [data-swipe-pane]'));
  if (!snapshot.open || !editable || !inDialog || !field) {
    revealedField = null;
    return;
  }
  const reveal = shouldRevealField({
    open: snapshot.open,
    editable,
    inDialog,
    sameField: field === revealedField,
    sameHeight: snapshot.viewportHeightPx === revealedHeight,
  });
  if (!reveal) return;
  revealedField = field;
  revealedHeight = snapshot.viewportHeightPx;
  // Next frame: the sheet has to have taken its new size before "nearest"
  // means anything. "nearest" moves the sheet's own scroll only as far as it
  // takes, and does nothing at all when the field is already in view.
  window.requestAnimationFrame(() => {
    if (document.activeElement === field) field.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
}

function update() {
  // Undo the pan BEFORE measuring, so the numbers written describe the page
  // as it will paint, not the pan being taken back.
  if (snapshot.open || isEditableElement(document.activeElement as HTMLElement | null)) undoPan();
  const next = read();
  if (
    next.open === snapshot.open &&
    next.viewportHeightPx === snapshot.viewportHeightPx &&
    next.insetPx === snapshot.insetPx &&
    next.offsetTopPx === snapshot.offsetTopPx
  ) {
    // Same keyboard, maybe a different field: tapping the next field in a
    // sheet still has to bring it into view.
    revealFocusedField();
    return;
  }
  const closed = snapshot.open && !next.open;
  snapshot = next;
  if (glides && inAssistantBox(document.activeElement)) startGlide();
  writeRoot(next);
  // Closing puts the page back exactly where it was: a locked frame has no
  // scroll position of its own to return to, so that is the top.
  if (closed) undoPan();
  revealFocusedField();
  for (const listener of listeners) listener();
}

// Viewport events come in bursts (resize, scroll and focus together, several a
// frame while iOS slides the keyboard). One measurement per frame is enough,
// and it lands in the frame that paints.
let frame = 0;
/** iOS only: elsewhere the browser resizes the page itself, in step with the keyboard. */
let glides = false;
function handleViewportChange() {
  if (frame) return;
  frame = window.requestAnimationFrame(() => {
    frame = 0;
    update();
  });
}

// iOS sometimes skips the LAST viewport event of a keyboard slide, opening as
// well as closing, which left the box where an in-between reading put it.
// Measuring again on a few beats after focus changes covers the whole slide
// (about 250 to 500ms) whatever iOS sends.
const SETTLE_DELAYS_MS = [0, 80, 200, 350, 550, 900];
const settleTimers = new Set<number>();
function settle() {
  for (const timer of settleTimers) window.clearTimeout(timer);
  settleTimers.clear();
  for (const delay of SETTLE_DELAYS_MS) {
    const timer = window.setTimeout(() => {
      settleTimers.delete(timer);
      handleViewportChange();
      if (delay === SETTLE_DELAYS_MS[SETTLE_DELAYS_MS.length - 1]) rememberKeyboard();
    }, delay);
    settleTimers.add(timer);
  }
}

/** Once the slide is over: the height the next tap will move to. */
function rememberKeyboard() {
  if (!glides || !inAssistantBox(document.activeElement)) return;
  const measured = measure();
  const width = window.innerWidth;
  if (!measured.open) {
    // Focused and still no keyboard: a real one is plugged in. Stop expecting.
    forgetRememberedHeight(width);
    return;
  }
  writeRememberedHeight(width, measured.viewportHeightPx);
}

/**
 * Whether a finger on `target` can scroll something: an ancestor that scrolls
 * and has more to show, or a field (moving the caret or a selection). Read
 * once per touch, on touchstart, not on every move.
 */
function touchCanScroll(target: EventTarget | null): boolean {
  let element = target instanceof Element ? target : null;
  if (isEditableElement(element as HTMLElement | null)) return true;
  while (element && element !== document.body && element !== document.documentElement) {
    const style = window.getComputedStyle(element);
    if (/(auto|scroll)/.test(style.overflowY) && element.scrollHeight > element.clientHeight + 1) return true;
    if (/(auto|scroll)/.test(style.overflowX) && element.scrollWidth > element.clientWidth + 1) return true;
    element = element.parentElement;
  }
  return false;
}

// While the keyboard is up on a locked layout, a drag that would not scroll a
// list (the chat, a row of chips) would drag the whole page under the keyboard
// instead. That drag is stopped; the chat itself still scrolls.
let touchMayScroll = true;
function onTouchStart(event: TouchEvent) {
  touchMayScroll = !(snapshot.open && isLockedLayout()) || touchCanScroll(event.target);
}
function onTouchMove(event: TouchEvent) {
  if (touchMayScroll || event.touches.length > 1) return;
  if (!snapshot.open || !isLockedLayout()) return;
  if (event.cancelable) event.preventDefault();
}

function onFocusIn(event: FocusEvent) {
  if (glides && event.target instanceof Element && inAssistantBox(event.target) && isEditableElement(event.target as HTMLElement)) {
    expectKeyboard();
    if (expected) startGlide();
  }
  handleViewportChange();
  settle();
}

function onFocusOut(event: FocusEvent) {
  expected = null;
  // Now, not a frame later: the box hides when it has no focus and the keyboard
  // is up, unless it is on its way down.
  if (glides && snapshot.open && event.target instanceof Element && inAssistantBox(event.target)) startGlide();
  // activeElement is still the old field inside focusout, so wait a tick.
  settle();
}

function onWindowScroll() {
  // The document scrolling while the keyboard is up is iOS revealing the
  // field; on a locked layout it is taken back in the same frame.
  if (snapshot.open) handleViewportChange();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!listening) {
    listening = true;
    baselineWidth = window.innerWidth;
    baselineHeight = readViewportHeight();
    snapshot = measure();
    writeRoot(snapshot);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', onWindowScroll, { passive: true });
    // `scroll` matters on iOS: the visual viewport can slide within the
    // layout viewport without either resizing, which changes the overlap.
    window.visualViewport?.addEventListener('resize', handleViewportChange);
    window.visualViewport?.addEventListener('scroll', handleViewportChange);
    // Focus decides whether a keyboard can be up at all (see measure), and
    // iOS can drop the last event of a slide, so measure again on a few beats
    // after a field gains or loses focus.
    uninstallFocus = installFocusInPlace();
    glides = isIosTouch({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints });
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: false });
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    listening = false;
    window.removeEventListener('resize', handleViewportChange);
    window.removeEventListener('scroll', onWindowScroll);
    window.visualViewport?.removeEventListener('resize', handleViewportChange);
    window.visualViewport?.removeEventListener('scroll', handleViewportChange);
    uninstallFocus();
    document.removeEventListener('focusin', onFocusIn);
    document.removeEventListener('focusout', onFocusOut);
    document.removeEventListener('touchstart', onTouchStart);
    document.removeEventListener('touchmove', onTouchMove);
    for (const timer of settleTimers) window.clearTimeout(timer);
    settleTimers.clear();
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    // Sign-out, or a route that drops the shell, must not strand a stale
    // "keyboard is open" that would shrink the next page.
    snapshot = INITIAL_STATE;
    expected = null;
    endGlide();
    clearRoot();
  };
}

/**
 * Live keyboard/viewport state. `useSyncExternalStore` rather than a
 * state+effect pair for the same reason `useIsDesktopViewport` uses it: the
 * measurement stays out of render, and the server snapshot is a stable
 * "closed" so SSR and the first client paint agree.
 */
export function useKeyboardViewport(): KeyboardViewportState {
  const getSnapshot = useCallback(() => snapshot, []);
  const getServerSnapshot = useCallback(() => INITIAL_STATE, []);
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** True while the on-screen keyboard is covering the bottom of the screen. */
export function useKeyboardOpen(): boolean {
  return useKeyboardViewport().open;
}
