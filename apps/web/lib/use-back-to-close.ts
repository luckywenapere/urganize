'use client';

import { useEffect, useRef } from 'react';
import { browserBackEnv, createBackManager } from '@/lib/back-to-close';

let manager: ReturnType<typeof createBackManager> | null = null;
function getManager() {
  if (!manager) manager = createBackManager(browserBackEnv());
  return manager;
}

/**
 * Close an overlay and then go to another page: `closeThenGo(onClose, () =>
 * router.push(href))`. Calling the two one after the other loses the page move,
 * because giving the overlay's history entry back is a Back (#1791).
 */
export function closeThenGo(close: () => void, go: () => void): void {
  getManager().leave(close, go);
}

/**
 * Let the OS back-swipe / browser Back close an overlay while it is open, and
 * give the history entry back when it closes another way. Overlays stack, so
 * Back closes the newest one first. Rules and reasons: lib/back-to-close.ts.
 *
 * Pass the overlay's own close function (the one that guards unsaved work, if
 * it has one): when that refuses, the entry is put back and Back is swallowed.
 * Nothing happens while `onClose` is undefined.
 */
export function useBackToClose(
  open: boolean,
  onClose: (() => void) | undefined,
  /** Still showing after the close ran? Defaults to the latest `open`. */
  isStillOpen?: () => boolean
): void {
  const openRef = useRef(open);
  const closeRef = useRef(onClose);
  const stillRef = useRef(isStillOpen);
  useEffect(() => {
    openRef.current = open;
    closeRef.current = onClose;
    stillRef.current = isStillOpen;
  });

  const active = open && Boolean(onClose);
  useEffect(() => {
    if (!active) return;
    // A sheet that unmounts when it closes never renders with open=false, so
    // its last `open` still says true. Gone counts as closed; otherwise Back
    // would put its entry back and the next Back would do nothing.
    let live = true;
    const handle = getManager().register(
      () => closeRef.current?.(),
      () => live && (stillRef.current ? stillRef.current() : openRef.current)
    );
    return () => {
      live = false;
      handle.release();
    };
  }, [active]);
}
