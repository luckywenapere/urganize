'use client';

import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { createLazyLoader } from '@/lib/lazy-loader';
import { LoadingMark } from '@urganize/ui/LoadingScreen';

type Waiting = {
  /** False while the code is on its way, true once the download has failed. */
  failed: boolean;
};

/**
 * A screen that is its own download (#1786). Unlike next/dynamic, a download that
 * fails stays inside this screen's place and never reaches the page's error
 * screen. Drawn at once when the code is already here.
 */
export function lazyScreen<P extends object>(
  fetchCode: () => Promise<ComponentType<P>>,
  waiting: (state: Waiting, props: NoInfer<P>) => ReactNode
) {
  // Boxed, so a component is never mistaken for a state updater.
  const loader = createLazyLoader(() => fetchCode().then((Screen) => ({ Screen })));

  function LazyScreen(props: P) {
    const [code, setCode] = useState(() => loader.ready());
    const [failed, setFailed] = useState(false);

    useEffect(() => {
      if (!code) loader.load().then(setCode, () => setFailed(true));
    }, [code]);

    return code ? <code.Screen {...props} /> : waiting({ failed }, props);
  }

  return Object.assign(LazyScreen, { preload: () => void loader.load().catch(() => undefined) });
}

/** The loading mark, or "This didn't load" with a reload button, centred in its place. */
export function ScreenWaiting({ failed }: Waiting) {
  if (!failed) {
    return (
      <div className="flex h-full min-h-24 items-center justify-center" role="status">
        <LoadingMark />
        <span className="sr-only">Loading</span>
      </div>
    );
  }
  return (
    <div className="flex h-full min-h-24 flex-col items-center justify-center gap-4 px-5 py-4 text-center" role="alert">
      <p className="text-sm leading-6 text-content-secondary">This didn’t load. Check your connection, then reload.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="motion-press inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-content-inverse"
      >
        Reload the page
      </button>
    </div>
  );
}
