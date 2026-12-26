'use client';

// The Fan page sheet (#1676): the drop's public page, urganize.co/<artist>/
// <release>, one tap from the drop menu. The address, Copy link and Open page,
// and since #1805 (mock docs/mocks/sell-released-song) the songs and their
// sale, so a drop with no project, or one already out, can sell here too.

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@urganize/ui';
import { Copy, ExternalLink, Music, X } from '@/components/icons';
import { DialogPanel } from '@/components/shared/DialogPanel';
import { SkeletonBlock } from '@/components/loading/SkeletonBlock';
import { lockBodyScroll } from '@/lib/body-scroll-lock';
import { canAddSong, fanPageIntro, fanPageSongLine, type FanPagePayload, type FanPageSong } from '@/lib/fan-page-sale';
import { useFanPageSheetStore } from '@/stores/useFanPageSheetStore';
import { useReleaseStore } from '@/stores/useReleaseStore';
import { SongSaleSheet } from '@/components/songs/SongSaleSheet';
import { songAuthToken } from '@/components/songs/SongSheets';
import { MAX_SONG_TITLE } from '@/lib/songs/rules';
import { useSceneOverlay } from '@/components/workspace/useSceneOverlay';

type State = { kind: 'loading' } | { kind: 'ready'; page: FanPagePayload } | { kind: 'error' };
/** The song being put on sale or edited. 'new' is one the drop does not have yet. */
type Selling = null | 'new' | FanPageSong;

const outlineButton =
  'motion-focus motion-press inline-flex h-12 w-full items-center justify-center rounded-full border border-stroke-control text-[15px] font-semibold text-content-primary hover:bg-bg-hover';
const pillButton =
  'motion-focus motion-press inline-flex h-11 shrink-0 items-center rounded-full border border-stroke-control px-4 text-sm font-semibold text-content-primary hover:bg-bg-hover';

const ignoreClose = () => undefined;

async function loadFanPage(releaseId: string): Promise<State> {
  const response = await fetch(`/api/releases/${encodeURIComponent(releaseId)}/fan-page`, {
    headers: { Authorization: `Bearer ${await songAuthToken()}`, 'x-urganize-prefetch': '1' },
    cache: 'no-store',
  });
  if (!response.ok) return { kind: 'error' };
  return { kind: 'ready', page: (await response.json()) as FanPagePayload };
}

async function createSong(releaseId: string, title: string): Promise<{ songId: string } | { error: string }> {
  const response = await fetch(`/api/releases/${encodeURIComponent(releaseId)}/songs`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await songAuthToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });
  const body = (await response.json().catch(() => ({}))) as { songId?: string; error?: string };
  return response.ok && body.songId ? { songId: body.songId } : { error: body.error || 'Could not add the song.' };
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
  const [selling, setSelling] = useState<Selling>(null);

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

  const page = state.kind === 'ready' ? state.page : null;

  // The sale sheet opens OVER this one, which hides but stays mounted: swapping
  // one dialog for another races the history entry each holds (Back closes
  // sheets, lib/back-to-close.ts) and could leave the drop's page.
  const song = selling === 'new' ? null : selling;
  const saleSheet =
    selling && page ? (
      <SongSaleSheet
        songId={song?.id ?? null}
        songTitle={song?.title ?? title.slice(0, MAX_SONG_TITLE)}
        onClose={onClose}
        fanPage={{
          file: song?.file ?? null,
          askName: !song && page.releaseType !== 'single',
          lock: page.lock,
          createSong: (name) => createSong(releaseId, name),
          onBack: () => {
            setSelling(null);
            load();
          },
        }}
      />
    ) : null;

  return (
    <>
      {createPortal(
    <div className={`fixed inset-0 z-[170] ${saleSheet ? 'invisible' : ''}`}>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-black/60" />
      <DialogPanel
        label="Your fan page"
        // Every dialog hears Escape: under the sale sheet this one stays quiet,
        // or Escape would close an upload that is still running.
        onClose={saleSheet ? ignoreClose : onClose}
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
            // The live page of a single: its line, link, Copy link and song box.
            <>
              <SkeletonBlock className="h-5 w-3/4" />
              <SkeletonBlock className="h-12 w-full rounded-full" />
              <SkeletonBlock className="-mt-2 h-12 w-full rounded-full" />
              <SkeletonBlock className="h-[78px] w-full rounded-xl" />
            </>
          ) : page ? (
            <FanPageBody
              title={title}
              page={page}
              copied={copied}
              onCopy={(url) => void copy(url)}
              onSell={setSelling}
              onDistribute={() => {
                onClose();
                openScene('distribute', releaseId);
              }}
            />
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
      )}
      {saleSheet}
    </>
  );
}

/** One main button at a time: Sell until something is on sale, then Copy link. */
function FanPageBody({
  title,
  page,
  copied,
  onCopy,
  onSell,
  onDistribute,
}: {
  title: string;
  page: FanPagePayload;
  copied: boolean;
  onCopy: (url: string) => void;
  onSell: (song: 'new' | FanPageSong) => void;
  onDistribute: () => void;
}) {
  const { url, songs, canWrite } = page;
  const first = songs[0] ?? null;
  // One song that was never priced (or no song at all) gets the big button;
  // anything else is a list with a small button on each row.
  const pitchSale = canWrite && (!first ? canAddSong(page.releaseType, 0) : songs.length === 1 && first.state === 'none');
  const sellLabel = page.releaseType === 'single' || first ? 'Sell this song' : 'Sell a song';
  const sell = () => onSell(first ?? 'new');
  const showList = songs.length > 0 && !(pitchSale && !url);

  return (
    <>
      <p className="text-sm text-content-secondary">{fanPageIntro({ title, url, out: page.out, canWrite, bankReview: page.bankReview, lock: page.lock, songs })}</p>

      {url ? (
        <div className="flex flex-col gap-2">
          <div className="flex h-12 items-center justify-between gap-2 rounded-full border border-stroke-control pl-5 pr-1 text-sm text-content-primary">
            <span className="truncate">{shown(url)}</span>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open page"
              className="motion-focus grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-bg-hover"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
          {pitchSale ? (
            <button type="button" className={`${outlineButton} gap-2`} onClick={() => onCopy(url)}>
              <Copy className="h-4 w-4" aria-hidden="true" />
              {copied ? 'Copied' : 'Copy link'}
            </button>
          ) : (
            <Button size="lg" className="w-full rounded-full" onClick={() => onCopy(url)} leftIcon={<Copy className="h-4 w-4" aria-hidden="true" />}>
              {copied ? 'Copied' : 'Copy link'}
            </Button>
          )}
        </div>
      ) : null}

      {!url && pitchSale ? (
        <div className="flex flex-col gap-1">
          <Button size="lg" className="w-full rounded-full" onClick={sell}>
            {sellLabel}
          </Button>
          <button
            type="button"
            onClick={onDistribute}
            className="motion-focus min-h-11 w-full rounded-full text-sm font-medium text-content-secondary hover:text-content-primary"
          >
            Distribute to stores
          </button>
        </div>
      ) : null}

      {showList || (url && pitchSale) ? (
        <div className="rounded-xl border border-stroke-default px-4 py-1.5">
          <ul className="max-h-[38dvh] divide-y divide-stroke-default overflow-y-auto">
            {(songs.length ? songs : [null]).map((song) => (
              <li key={song?.id ?? 'new'} className="flex min-h-[64px] items-center gap-3 py-2">
                {page.coverUrl ? (
                  <span
                    aria-hidden="true"
                    className="h-11 w-11 shrink-0 rounded-lg bg-cover bg-center"
                    style={{ backgroundImage: `url("${page.coverUrl}")` }}
                  />
                ) : (
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-bg-hover text-content-primary">
                    <Music className="h-5 w-5" aria-hidden="true" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-content-primary">{song?.title ?? title}</span>
                  <span className="block text-[13px] text-content-secondary">{song ? fanPageSongLine(song) : 'Not on sale yet'}</span>
                </span>
                {song && canWrite && !pitchSale ? (
                  <button
                    type="button"
                    className={pillButton}
                    aria-label={song.state === 'none' ? `Sell ${song.title}` : `Edit the sale of ${song.title}`}
                    onClick={() => onSell(song)}
                  >
                    {song.state === 'none' ? 'Sell' : 'Edit'}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          {url && pitchSale ? (
            <div className="pb-3">
              <p className="pb-3 text-sm text-content-secondary">Fans can buy it here too. They pay once and keep the song.</p>
              <Button size="lg" className="w-full rounded-full" onClick={sell}>
                {sellLabel}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {canWrite && songs.length > 0 && canAddSong(page.releaseType, songs.length) ? (
        <button
          type="button"
          onClick={() => onSell('new')}
          className="motion-focus min-h-11 w-full rounded-full text-sm font-medium text-content-secondary hover:text-content-primary"
        >
          Add another song
        </button>
      ) : null}

      {/* Nothing live and nothing to sell from here: the way to the stores. */}
      {!url && !pitchSale ? (
        <button type="button" className={outlineButton} onClick={onDistribute}>
          Distribute to stores
        </button>
      ) : null}
    </>
  );
}
