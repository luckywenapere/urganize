'use client';

// Opens the Add an artist sheet the moment it is tapped, even on slow
// internet (#1731).
//
// The sheet's code (AddArtistDialog) is its own file so it stays out of every
// page's first load. Before this, it came in through next/dynamic: until the
// file arrived a tap showed nothing at all, and if the file failed to load the
// error reached the app's error page. Now a small sheet with a loading line
// shows straight away, the file is fetched with retries (and early, when the
// browser is idle), and a file that still fails offers Try again instead of
// taking the app down.

import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { createPortal } from 'react-dom';
import { importWithRetry } from '@/lib/import-with-retry';
import { useShellStore } from '@/stores/useShellStore';

let loadedHost: ComponentType | null = null;
let pendingHost: Promise<ComponentType> | null = null;

/** Fetches the sheet's code once; a failed fetch can be tried again. */
export function loadAddArtistHost(): Promise<ComponentType> {
  if (loadedHost) return Promise.resolve(loadedHost);
  if (!pendingHost) {
    pendingHost = importWithRetry(() => import('@/components/artists/AddArtistDialog'))
      .then((module) => {
        loadedHost = module.AddArtistHost;
        return module.AddArtistHost;
      })
      .catch((error: unknown) => {
        pendingHost = null;
        throw error;
      });
  }
  return pendingHost;
}

type IdleWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (handle: number) => void;
};

/** Mounted once by the shell in place of the old dynamic AddArtistHost. */
export function AddArtistHostLazy() {
  const request = useShellStore((state) => state.addArtist);
  const close = useShellStore((state) => state.closeAddArtist);
  const [Host, setHost] = useState<ComponentType | null>(() => loadedHost);
  const [failed, setFailed] = useState(false);
  // Failed loads since the page opened. After a new deploy an old tab asks for
  // files that are gone, and only a reload fixes that, so the second failure
  // offers a reload instead of another try.
  const [failures, setFailures] = useState(0);

  // The idle fetch and an early tap can share one pending fetch; handle each
  // fetch once, so one failure counts once.
  const handled = useRef<Promise<ComponentType> | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    const attempt = loadAddArtistHost();
    if (handled.current === attempt) return;
    handled.current = attempt;
    attempt.then(
      (component) => setHost(() => component),
      () => {
        setFailed(true);
        setFailures((count) => count + 1);
      }
    );
  }, []);

  // Fetch it while the browser is idle, so a first tap rarely has to wait.
  useEffect(() => {
    if (loadedHost) return;
    const idleWindow = window as IdleWindow;
    if (idleWindow.requestIdleCallback) {
      const handle = idleWindow.requestIdleCallback(load, { timeout: 5000 });
      return () => idleWindow.cancelIdleCallback?.(handle);
    }
    const timer = window.setTimeout(load, 2000);
    return () => window.clearTimeout(timer);
  }, [load]);

  // Opened before the file arrived: fetch it now (again, if an early try failed).
  useEffect(() => {
    if (request && !Host) load();
  }, [request, Host, load]);

  if (Host) return <Host />;
  if (!request) return null;
  const retry = failures >= 2 ? () => window.location.reload() : load;
  return <AddArtistWaitingSheet failed={failed} reload={failures >= 2} onRetry={retry} onClose={close} />;
}

function AddArtistWaitingSheet({
  failed,
  reload,
  onRetry,
  onClose,
}: {
  failed: boolean;
  reload: boolean;
  onRetry: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-x-0 top-0 z-[220] flex h-[100dvh] items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:px-4 sm:py-8"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-artist-waiting-title"
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-stroke-default bg-bg-elevated p-5 pb-7 shadow-xl sm:rounded-2xl sm:p-6"
      >
        <h2 id="add-artist-waiting-title" className="font-display text-[28px] text-content-primary">
          Add an artist
        </h2>
        <div aria-live="polite">
          {failed ? (
            <>
              <p className="mt-1 text-sm leading-6 text-content-secondary">
                This didn’t load. Check your connection and try again.
              </p>
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={onRetry}
                  className="motion-press inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-content-inverse transition-opacity duration-fast ease-standard hover:opacity-90"
                >
                  {reload ? 'Reload the page' : 'Try again'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="motion-press inline-flex min-h-11 items-center justify-center rounded-full border border-stroke-control px-5 text-sm font-semibold text-content-primary"
                >
                  Close
                </button>
              </div>
            </>
          ) : (
            <p className="mt-1 text-sm leading-6 text-content-secondary">Loading…</p>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
