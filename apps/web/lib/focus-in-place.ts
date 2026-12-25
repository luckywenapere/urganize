/**
 * Typing in a pinned layout without iOS moving the page under it.
 *
 * iOS answers a focused field that the keyboard is about to cover by panning
 * the whole page up to it. The phone tabs, sheets and chats are fixed frames
 * that follow the keyboard by themselves, so the pan fought them and the
 * screen jumped for about a second (Dec 23, 2026 report). iOS decides where to
 * pan at the moment of focus, so the field is moved off the top for that
 * moment: there is nothing below the keyboard to reveal, and no pan starts.
 *
 * lib/keyboard-viewport.ts installs this once for the whole app, so a new
 * field needs nothing of its own. A field in an ordinary scrolling page is
 * left to iOS, whose single scroll is the right answer there.
 */

import { isEditableElement } from './editable-element';

export function isIosTouch(env: { userAgent: string; maxTouchPoints: number }): boolean {
  if (/iPhone|iPad|iPod/.test(env.userAgent)) return true;
  // An iPad asks for desktop pages by calling itself a Mac; no Mac has touch.
  return /Macintosh/.test(env.userAgent) && env.maxTouchPoints > 1;
}

/**
 * Safari 26 on an iPhone floats its address as a small pill over the bottom of
 * the page while the keyboard is up, and sometimes counts that strip as visible
 * (lib/keyboard-memory.ts tells which).
 * Only a Safari tab has it: not our app, a home-screen install or Chrome.
 */
export function showsAddressPill(env: { userAgent: string; standalone: boolean }): boolean {
  if (env.standalone || !/iPhone|iPod/.test(env.userAgent) || !/Safari\//.test(env.userAgent)) return false;
  const version = /Version\/(\d+)/.exec(env.userAgent);
  return version !== null && Number(version[1]) >= 26;
}

/** A tap, not a drag that began on the box or a long press for the paste menu. */
export function isPlainTap(touch: { dx: number; dy: number; ms: number }): boolean {
  return Math.hypot(touch.dx, touch.dy) < 10 && touch.ms < 450;
}

/** An element that already follows the keyboard, or turns fixed when it opens. */
const FRAME_SELECTOR = '[aria-modal="true"], [data-swipe-pane], [data-chat-layout]';

function inPinnedFrame(field: HTMLElement): boolean {
  if (field.closest(FRAME_SELECTOR)) return true;
  for (let el: HTMLElement | null = field; el && el !== document.body; el = el.parentElement) {
    if (window.getComputedStyle(el).position === 'fixed') return true;
  }
  return false;
}

/** Fields whose native picker needs the real tap. */
const PICKER_TYPES = new Set(['date', 'datetime-local', 'month', 'time', 'week']);

export function takesTyping(field: {
  tagName?: string;
  type?: string;
  isContentEditable?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
}): boolean {
  if (field.disabled || field.readOnly) return false;
  return isEditableElement(field) && !PICKER_TYPES.has(String(field.type ?? '').toLowerCase());
}

/**
 * The field a tap would focus: the one tapped, or the one a tapped label
 * belongs to (the browser focuses that itself, without our focus()). A button
 * or link inside a label does its own thing.
 */
export function fieldForTap(target: Element): HTMLElement | null {
  const field = target.closest<HTMLElement>('input, textarea, [contenteditable="true"]');
  if (field) return field;
  const label = target.closest('label');
  if (!label) return null;
  const control = target.closest('button, a[href], select, [role="button"]');
  if (control && label.contains(control)) return null;
  return label.control;
}

/** Fields off the top right now: a second focus in the same frame must not save that as their place. */
const offTop = new WeakSet<HTMLElement>();

/** Focus with the field off the top of the screen, then put it straight back. */
export function focusOffTop(field: HTMLElement, focus: (options: FocusOptions) => void): void {
  if (offTop.has(field)) {
    focus({ preventScroll: true });
    return;
  }
  offTop.add(field);
  const { transform, transition } = field.style;
  field.style.transition = 'none';
  field.style.transform = 'translateY(-2000px)';
  focus({ preventScroll: true });
  requestAnimationFrame(() => {
    offTop.delete(field);
    field.style.transform = transform;
    // Read the layout so the way back is not animated by the field's own transition.
    void field.offsetHeight;
    field.style.transition = transition;
  });
}

function caretToEnd(field: HTMLElement) {
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
  try {
    field.setSelectionRange(field.value.length, field.value.length);
  } catch {
    // Number and email fields have no selection to set.
  }
}

/**
 * iOS only; a no-op everywhere else. Covers both ways a field gets focus: a
 * tap, and our own focus() calls (autoFocus included) when a sheet opens.
 * Returns the undo.
 */
export function installFocusInPlace(): () => void {
  if (!isIosTouch({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints })) return () => undefined;

  const nativeFocus = HTMLElement.prototype.focus;
  function patchedFocus(this: HTMLElement, options?: FocusOptions) {
    if (document.activeElement !== this && takesTyping(this) && inPinnedFrame(this)) {
      focusOffTop(this, (inPlace) => nativeFocus.call(this, { ...options, ...inPlace }));
      return;
    }
    nativeFocus.call(this, options);
  }
  HTMLElement.prototype.focus = patchedFocus;

  let start: { x: number; y: number; at: number } | null = null;
  const onStart = (event: TouchEvent) => {
    const touch = event.touches[0];
    start = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY, at: event.timeStamp } : null;
  };
  const onEnd = (event: TouchEvent) => {
    const from = start;
    start = null;
    if (!from || !event.cancelable || event.defaultPrevented || !(event.target instanceof Element)) return;
    const field = fieldForTap(event.target);
    // Once it has focus, taps move the caret as usual.
    if (!field || field === document.activeElement || !takesTyping(field) || !inPinnedFrame(field)) return;
    const touch = event.changedTouches[0];
    if (!isPlainTap({ dx: touch.clientX - from.x, dy: touch.clientY - from.y, ms: event.timeStamp - from.at })) return;
    event.preventDefault();
    // Inside the tap: iOS only raises the keyboard for a focus made there.
    field.focus();
    caretToEnd(field);
    // preventDefault also cancelled the click, which some fields listen for.
    field.click();
  };
  document.addEventListener('touchstart', onStart, { passive: true });
  document.addEventListener('touchend', onEnd, { passive: false });
  return () => {
    document.removeEventListener('touchstart', onStart);
    document.removeEventListener('touchend', onEnd);
    if (HTMLElement.prototype.focus === patchedFocus) HTMLElement.prototype.focus = nativeFocus;
  };
}
