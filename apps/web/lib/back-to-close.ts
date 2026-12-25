// The OS back-swipe / browser Back closes the topmost open overlay (QA,
// 2026-10-21). Only Settings used to do this; every other sheet and dialog let
// Back navigate away from the page underneath.
//
// Opening an overlay pushes ONE history entry (state null, same URL: the
// settings-history trick, so Next syncs it). Back pops it and closes the
// overlay. Closing by its own X / scrim / Escape gives the entry back with
// go(-n), so no duplicate page is left behind. Overlays stack: Back closes the
// newest one first. Pure (the environment is injected) so vitest holds the
// rules; lib/use-back-to-close.ts is the React wrapper.
//
// Closing and then going to another page needs care (#1791). The go() above is
// a Back, and Next.js drops a page move that is still loading when a Back
// arrives, so the person stayed where they were. `leave` closes first, waits
// for the entry to be given back, and only then moves. Where a move started
// first anyway (a link in the sheet, a callback further up), closing keeps its
// hands off history: one extra Back step is better than a lost page move.

import { pageMove } from './page-move';

export type BackEnv = {
  /** Push a history entry for the current URL (state null). */
  push: () => void;
  /** history.go(-steps). */
  back: (steps: number) => void;
  /** The current URL, used to detect that the page moved on underneath us. */
  href: () => string;
  /** A move to another page is still loading (lib/page-move.ts). */
  moving: () => boolean;
  /** Run `fn` after `ms` (injected so tests do not wait). */
  schedule: (fn: () => void, ms: number) => void;
  now: () => number;
  /** Attach the one popstate listener; returns its remover. */
  listen: (handler: () => void) => () => void;
};

export type BackHandle = { release: () => void };

type Entry = {
  id: number;
  onBack: () => void;
  isOpen: () => boolean;
  /** Pushed at this URL; a go() is only safe while the URL is still this one. */
  href: string;
  /** The overlay closed out of order: its history entry is still there, to be
   *  drained when the entries above it go. */
  inactive: boolean;
};

/** How long we wait for the popstate our own go() causes before giving up. */
const PROGRAMMATIC_WINDOW_MS = 1000;
/** `leave` moves on after this long even if the overlay never gave way. */
const LEAVE_FALLBACK_MS = 1000;
/** After Back closes an overlay, how long it has to actually go away. */
const REPUSH_CHECK_MS = 120;

export function createBackManager(env: BackEnv) {
  const stack: Entry[] = [];
  let nextId = 1;
  let unlisten: (() => void) | null = null;
  // popstate events our own go() will cause: they are not the person's Back.
  let pending = 0;
  let pendingUntil = 0;
  // Page moves waiting for a closing overlay to give its entry back.
  let leaving: Array<{ closing: Entry | null; go: () => void }> = [];

  /** A popstate that never came must not hold anything up for good. */
  const expirePending = () => {
    if (pending > 0 && env.now() > pendingUntil) pending = 0;
  };

  const isOpenEntry = (entry: Entry) => stack.includes(entry) && !entry.inactive;

  /** Run the page moves whose overlay has closed, once no go() is in flight. */
  const flushLeaving = () => {
    expirePending();
    if (pending > 0 || leaving.length === 0) return;
    const ready = leaving.filter((move) => !move.closing || !isOpenEntry(move.closing));
    leaving = leaving.filter((move) => !ready.includes(move));
    ready.forEach((move) => move.go());
  };

  const markProgrammatic = () => {
    expirePending();
    pending += 1;
    pendingUntil = env.now() + PROGRAMMATIC_WINDOW_MS;
  };

  /** Inactive entries now on top of the stack: their history entries are stale. */
  const drainInactiveTop = (): number => {
    let drained = 0;
    while (stack.length > 0 && stack[stack.length - 1].inactive) {
      stack.pop();
      drained += 1;
    }
    return drained;
  };

  const detachIfIdle = () => {
    // Stay until the popstate of our own go() has come: it must be counted.
    if (stack.length === 0 && pending === 0 && unlisten) {
      unlisten();
      unlisten = null;
    }
  };

  const attach = () => {
    if (unlisten) return;
    unlisten = env.listen(onPopState);
  };

  function onPopState() {
    expirePending(); // if the expected event never came, do not swallow a real one
    if (pending > 0) {
      pending -= 1;
      detachIfIdle();
      flushLeaving();
      return;
    }
    // The browser removed the top history entry, which is the top overlay's
    // (the top is never stale at rest: releasing it pops it).
    const top = stack.pop();
    if (!top) {
      detachIfIdle();
      return;
    }
    // Overlays that closed out of order left entries under it: step over them.
    const stale = drainInactiveTop();
    if (stale > 0) {
      markProgrammatic();
      env.back(stale);
    }
    top.onBack();
    // A dialog that guards unsaved work may refuse to close. It is still on
    // screen with no entry behind it, so put one back.
    env.schedule(() => {
      if (!top.isOpen()) return;
      top.inactive = false;
      top.href = env.href();
      env.push();
      stack.push(top);
      attach();
    }, REPUSH_CHECK_MS);
    detachIfIdle();
    flushLeaving();
  }

  return {
    /** An overlay opened. Returns the handle to release when it closes. */
    register(onBack: () => void, isOpen: () => boolean = () => true): BackHandle {
      const entry: Entry = {
        id: nextId++,
        onBack,
        isOpen,
        href: env.href(),
        inactive: false,
      };
      env.push();
      stack.push(entry);
      attach();
      return {
        release: () => {
          const index = stack.indexOf(entry);
          // Already taken off by the browser's Back (or released twice).
          if (index === -1) return;
          if (index !== stack.length - 1) {
            // Closed out of order: its entry stays until the ones above go.
            entry.inactive = true;
            flushLeaving();
            return;
          }
          stack.pop();
          const stale = drainInactiveTop();
          const steps = 1 + stale;
          // Only unwind history while the page is still the one we pushed on.
          // If the person navigated elsewhere (a link inside the overlay),
          // back() would undo that navigation. The same goes for a move that is
          // still loading: back() would cancel it.
          if (env.href() === entry.href && !env.moving()) {
            markProgrammatic();
            env.back(steps);
          }
          detachIfIdle();
          flushLeaving();
        },
      };
    },
    /** Close the newest open overlay, then go to another page. */
    leave(close: () => void, go: () => void): void {
      expirePending();
      const closing = stack.filter((entry) => !entry.inactive).pop() ?? null;
      if (!closing && pending === 0) {
        close();
        go();
        return;
      }
      let gone = false;
      const goOnce = () => {
        if (gone) return;
        gone = true;
        // After every other popstate listener, the router's own included.
        env.schedule(go, 0);
      };
      leaving.push({ closing, go: goOnce });
      const giveUpWaiting = () => {
        if (gone) return;
        expirePending();
        if (pending > 0) {
          // A slow phone: our own Back is still on its way and would cancel the
          // page move, so wait for it, or until it is clear it will not come.
          env.schedule(giveUpWaiting, pendingUntil - env.now() + 1);
          return;
        }
        leaving = leaving.filter((move) => move.go !== goOnce);
        goOnce();
      };
      env.schedule(giveUpWaiting, LEAVE_FALLBACK_MS);
      close();
    },
    /** Test and debug aid. */
    depth: () => stack.length,
  };
}

export function browserBackEnv(): BackEnv {
  return {
    push: () => {
      window.history.pushState(null, '', window.location.href);
      // Next.js drops a loading page move for this too, so it is over.
      pageMove.cancel();
    },
    back: (steps) => {
      window.history.go(-steps);
    },
    href: () => window.location.href,
    moving: () => pageMove.isPending(),
    schedule: (fn, ms) => {
      window.setTimeout(fn, ms);
    },
    now: () => Date.now(),
    listen: (handler) => {
      window.addEventListener('popstate', handler);
      return () => window.removeEventListener('popstate', handler);
    },
  };
}
