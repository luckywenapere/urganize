'use client';

// The Fan page sheet (#1676, mock docs/mocks/fan-page-row): the drop's public
// page, urganize.co/<artist>/<release>, one tap from the drop menu. The
// address, Copy link and Open page; or, before the song is on a store or on
// sale, one line on what makes it go live and the way there.

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@urganize/ui';
import { X } from '@/components/icons';
import { DialogPanel } from '@/components/shared/DialogPanel';
import { SkeletonBlock } from '@/components/loading/SkeletonBlock';
import { lockBodyScroll } from '@/lib/body-scroll-lock';
import { supabase } from '@/lib/supabase/client';
import { useFanPageSheetStore } from '@/stores/useFanPageSheetStore';
import { useReleaseStore } from '@/stores/useReleaseStore';
import { useSceneOverlay } from '@/components/workspace/useSceneOverlay';

type State = { kind: 'loading' } | { kind: 'live'; url: string } | { kind: 'not-yet' } | { kind: 'error' };

async function loadFanPage(releaseId: string): Promise<State> {
  const { data } = await supabase.auth.getSession();
  const response = await fetch(`/api/releases/${encodeURIComponent(releaseId)}/fan-page`, {
    headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}`, 'x-urganize-prefetch': '1' },
  });
  if (!response.ok) return { kind: 'error' };
  const body = (await response.json()) as { url?: string | null };
  return body.url ? { kind: 'live', url: body.url } : { kind: 'not-yet' };
}

/** "https://urganize.co/dorian/lagos-nights" reads as "urganize.co/dorian/lagos-nights". */
const shown = (url: string) => url.replace(/^https?:\/\//, '');

export function FanPageSheet() {
  const releaseId = useFanPageSheetStore((s) => s.releaseId);
  const close = useFanPageSheetStore((s) => s.close);
  if (!releaseId) return null;
  return <FanPageSheetBody key={releaseId} releaseId={releaseId} onClose={close} />;
}

function FanPageSheetBody({ releaseId, onClose }: { releaseId: string; onClose: () => void }) {
  const title = useReleaseStore((s) => s.releases.find((r) => r.id === releaseId)?.title) || 'this drop';
  const { openScene } = useSceneOverlay();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    let live = true;
    loadFanPage(releaseId)
      .then((next) => live && setState(next))
      .catch(() => live && setState({ kind: 'error' }));
    return () => {
      live = false;
    };
  }, [releaseId]);

  useEffect(() => lockBodyScroll(), []);
  useEffect(() => load(), [load]);

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed inset-0 z-[170]">
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-black/60" />
      <DialogPanel
        label="Your fan page"
        onClose={onClose}
        className="absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-stroke-default bg-bg-surface px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 lg:inset-x-auto lg:bottom-auto lg:left-1/2 lg:top-1/2 lg:w-full lg:max-w-md lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-3xl lg:border lg:pb-6 lg:pt-5"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-stroke-strong lg:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between gap-3 pb-2">
          <h2 className="font-display text-[20px] font-semibold text-content-primary">Your fan page</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="motion-focus grid h-10 w-10 shrink-0 place-items-center rounded-full bg-bg-hover text-content-secondary hover:text-content-primary"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div aria-live="polite" className="flex flex-col gap-4">
          {state.kind === 'loading' ? (
            <>
              <SkeletonBlock className="h-4 w-3/4" />
              <SkeletonBlock className="h-12 w-full rounded-full" />
              <SkeletonBlock className="h-12 w-full rounded-full" />
            </>
          ) : state.kind === 'live' ? (
            <>
              <p className="text-sm text-content-secondary">Fans buy the song or play it on their app, from one link.</p>
              <div className="flex h-12 items-center rounded-full border border-stroke-control px-5 text-sm text-content-primary">
                <span className="truncate">{shown(state.url)}</span>
              </div>
              <div className="flex flex-col gap-2">
                <Button size="lg" className="w-full rounded-full" onClick={() => void copy(state.url)}>
                  {copied ? 'Copied' : 'Copy link'}
                </Button>
                <a
                  href={state.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="motion-focus inline-flex h-12 w-full items-center justify-center rounded-full border border-stroke-control text-[15px] font-semibold text-content-primary hover:bg-bg-hover"
                >
                  Open page
                </a>
              </div>
            </>
          ) : state.kind === 'not-yet' ? (
            <>
              <p className="text-sm text-content-secondary">It goes live once {title} is on a store or on sale.</p>
              <Button
                size="lg"
                className="w-full rounded-full"
                onClick={() => {
                  onClose();
                  openScene('distribute', releaseId);
                }}
              >
                Distribute now
              </Button>
            </>
          ) : (
            <>
              <p role="alert" className="text-sm text-content-secondary">Could not load your fan page.</p>
              <Button
                size="lg"
                variant="secondary"
                className="w-full rounded-full"
                onClick={() => {
                  setState({ kind: 'loading' });
                  load();
                }}
              >
                Try again
              </Button>
            </>
          )}
        </div>
      </DialogPanel>
    </div>,
    document.body
  );
}
