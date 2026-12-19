'use client';

import { ChevronRight, Pause, Play } from '@/components/icons';
import { Backdrop, Cover, FanFooter, Heading, Note, PlayButton, glass, primary, usePreview } from '@/components/fans/FanPage';
import type { ReleasePageData } from '@/lib/release-page-server';
import { outOnLine, songLength, type PageSong } from '@/lib/release-page';
import { formatNaira } from '@/lib/song-sales';

// A rollout's release page (#1626, mock docs/mocks/release-page): one link
// where a fan buys the song or plays it on any store. Same look as the buy
// page (components/fans/FanPage). Buying itself happens on the buy page, so
// paying, the receipt and the download live in one place.

const previewSrc = (token: string) => `/api/buy/${encodeURIComponent(token)}/preview`;
const buyHref = (token: string) => `/buy/${encodeURIComponent(token)}`;
const Label = ({ children }: { children: React.ReactNode }) => (
  <p className="px-1 text-[13px] font-semibold text-white/60">{children}</p>
);
const list = `${glass} gap-0 divide-y divide-white/10 p-0`;

function Stores({ stores, title }: { stores: ReleasePageData['stores']; title: string }) {
  return (
    <ul className={list}>
      {stores.map((store) => (
        <li key={store.url}>
          <a
            href={store.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Play ${title} on ${store.name}`}
            className="flex h-14 items-center justify-between px-5 transition-colors hover:bg-white/5"
          >
            <span className="text-[15px] font-medium text-white">{store.name}</span>
            <span className="flex items-center gap-1 text-[13px] text-white/70">
              Play
              <ChevronRight className="h-4 w-4" aria-hidden />
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** One song of an EP or album: its own 30 seconds and its own price. */
function SongRow({ song, out }: { song: PageSong; out: boolean }) {
  // No preview before release day: hearing it early is the leak buying-on-the-day avoids.
  const canPlay = Boolean(song.buyToken) && out;
  const preview = usePreview(canPlay ? previewSrc(song.buyToken as string) : null);
  return (
    <li className="flex h-14 items-center gap-3 px-4">
      {preview.element}
      {canPlay ? (
        <button
          type="button"
          onClick={preview.toggle}
          aria-label={preview.playing ? `Pause ${song.title}` : `Play 30 seconds of ${song.title}`}
          className="motion-press grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 text-white"
        >
          {preview.playing ? (
            <Pause className="h-3.5 w-3.5 fill-white" aria-hidden />
          ) : (
            <Play className="h-3.5 w-3.5 translate-x-px fill-white" aria-hidden />
          )}
        </button>
      ) : (
        <span className="h-9 w-9 shrink-0" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium text-white">{song.title}</p>
        {songLength(song.durationSeconds) ? (
          <p className="text-[11px] tabular-nums text-white/60">{songLength(song.durationSeconds)}</p>
        ) : null}
      </div>
      {song.buyToken && song.totalKobo != null && out ? (
        <a
          href={buyHref(song.buyToken)}
          aria-label={`Buy ${song.title} for ${formatNaira(song.totalKobo)}`}
          className="motion-press inline-flex h-9 shrink-0 items-center rounded-full border border-white/40 px-4 text-[13px] font-semibold text-white hover:bg-white/10"
        >
          {formatNaira(song.totalKobo)}
        </a>
      ) : (
        <span className="shrink-0 text-[13px] text-white/60">{out ? 'Not for sale' : ''}</span>
      )}
    </li>
  );
}

export function ReleasePageClient({ page }: { page: ReleasePageData }) {
  const { title, artistName, cover, songs, stores, smartLinkUrl, phase } = page;
  const out = phase === 'out';
  const onSale = songs.filter((song) => song.buyToken);
  // One song: the whole page is that song, with one big Buy and play on the cover.
  const single = songs.length <= 1 ? (onSale[0] ?? null) : null;
  const canPlay = out && Boolean(single?.buyToken);
  const preview = usePreview(canPlay ? previewSrc(single!.buyToken as string) : null);
  const line = !out && page.releaseDate
    ? outOnLine(page.releaseDate)
    : songs.length > 1
      ? `${artistName} · ${songs.length} songs`
      : artistName;

  return (
    <main className="relative isolate mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pb-6 pt-10 text-white lg:grid lg:max-w-[960px] lg:grid-cols-[400px_360px] lg:items-center lg:justify-center lg:gap-16 lg:py-16">
      <Backdrop cover={cover} />
      {preview.element}
      <Cover cover={cover} title={title} artistName={artistName}>
        {canPlay ? <PlayButton playing={preview.playing} title={title} onClick={preview.toggle} /> : null}
      </Cover>
      <div className="mt-10 flex flex-1 flex-col gap-6 lg:mt-0 lg:flex-none">
        <Heading title={title} line={line} />

        {out && single?.buyToken && single.totalKobo != null ? (
          <div className="flex flex-col gap-2">
            <a href={buyHref(single.buyToken)} className={primary}>
              Buy for {formatNaira(single.totalKobo)}
            </a>
            <Note>Pay once, keep the MP3</Note>
          </div>
        ) : null}

        {!out && smartLinkUrl ? (
          <div className="flex flex-col gap-2">
            <a href={smartLinkUrl} target="_blank" rel="noopener noreferrer" className={primary}>
              Pre-save
            </a>
            <Note>{onSale.length ? 'Buying opens on release day' : 'Get it the moment it comes out'}</Note>
          </div>
        ) : null}

        {songs.length > 1 ? (
          <div className="flex flex-col gap-2">
            <Label>{out && onSale.length ? 'Buy a song' : 'Songs'}</Label>
            <ul className={list}>
              {songs.map((song, index) => (
                <SongRow key={`${index}-${song.title}`} song={song} out={out} />
              ))}
            </ul>
          </div>
        ) : null}

        {out ? (
          <div className="flex flex-col gap-2">
            <Label>Listen on</Label>
            {stores.length ? (
              <Stores stores={stores} title={title} />
            ) : smartLinkUrl ? (
              <Stores stores={[{ name: 'Your music app', url: smartLinkUrl }]} title={title} />
            ) : (
              <p className={`${glass} text-[13px] text-white/70`}>
                Streaming links show up here once the stores list the song.
              </p>
            )}
          </div>
        ) : null}

        <div className="mt-auto lg:mt-0">
          <FanFooter label="Made with" />
        </div>
      </div>
    </main>
  );
}
