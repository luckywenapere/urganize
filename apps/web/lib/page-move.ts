// Is a move to another page still loading? (#1791)
//
// Next.js drops a page move that is still loading when a Back arrives, and
// closing an overlay gives its history entry back with exactly that
// (lib/back-to-close.ts). So before it does, it asks here. The router reports
// each move through `onRouterTransitionStart` in instrumentation-client.ts.
// In the root bundle: keep it free of imports.

/** A move that has not landed by now failed or was dropped. */
const MOVE_WINDOW_MS = 10_000;

export function createPageMoveTracker(env: { href: () => string; now: () => number }) {
  let started: { from: string; at: number } | null = null;
  return {
    start(url: string, type: string): void {
      const from = env.href();
      // Back and Forward cancel a move that is loading; they do not start one.
      started = type === 'traverse' || new URL(url, from).href === from ? null : { from, at: env.now() };
    },
    /** The move was dropped, so nothing is loading any more. */
    cancel(): void {
      started = null;
    },
    /** True until the address changes, which is when the new page is in. */
    isPending(): boolean {
      return started !== null && env.href() === started.from && env.now() - started.at < MOVE_WINDOW_MS;
    },
  };
}

export const pageMove = createPageMoveTracker({
  href: () => window.location.href,
  now: () => Date.now(),
});
