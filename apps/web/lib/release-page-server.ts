// A rollout's public release page (#1626): the reads and the one write. The
// rules live in lib/release-page.ts; this file only fetches and stamps.
//
// Server only, service-role reads: the page is public, so nothing here may
// return anything a fan should not see. The payload is built field by field.

import type { Db } from '@/lib/supabase/database';
import { canGoPublic, type ArtistLock } from '@/lib/artist-verification';
import { isArtistTakenDown, loadArtistLock } from '@/lib/artist-verification-server';
import { loadCoverArtUrlMap } from '@/lib/cover-art';
import { loadSmartLinkRow, refreshLinkPlatforms } from '@/lib/altlink/server';
import { createAltlinkClient, isAltlinkConfigured, type AltlinkClient } from '@/lib/altlink/client';
import { listReleaseSongs } from '@/lib/songs/server';
import { BUY_COVER_FALLBACK_COLOR, songCover, SONG_SALES_TABLE } from '@/lib/song-sales-server';
import { chargeForPrice } from '@/lib/song-sales';
import type { SmartLinkPlatform } from '@/lib/altlink/rules';
import {
  buildPageSlug,
  hasReleasePageContent,
  isPageSlugParts,
  releasePageUrl,
  releasePhase,
  storeRows,
  type PageSong,
  type ReleasePhase,
  type StoreRow,
} from '@/lib/release-page';

type Row = Record<string, unknown>;
const text = (value: unknown): string => (typeof value === 'string' ? value : value == null ? '' : String(value));

export type ReleasePageData = {
  title: string;
  artistName: string;
  releaseDate: string | null;
  phase: ReleasePhase;
  cover: { url: string | null; color: string };
  songs: PageSong[];
  stores: StoreRow[];
  /** Altlink's page, used for pre-save before release day. */
  smartLinkUrl: string | null;
};

const RELEASE_COLUMNS = 'id,title,artist_id,artist_name,release_date,artwork_asset_id,page_slug';

const ASK_ALTLINK_EVERY_MS = 10 * 60 * 1000;
const lastAsked = new Map<string, number>();
/** True at most once per link per 10 minutes on this server. */
export function shouldAskAltlink(linkId: string, now: number): boolean {
  const last = lastAsked.get(linkId);
  if (last !== undefined && now - last < ASK_ALTLINK_EVERY_MS) return false;
  lastAsked.set(linkId, now);
  return true;
}

/** The page for urganize.co/<artist>/<release>, or null when there is none. */
export async function loadReleasePage(
  admin: Db,
  artist: string,
  release: string,
  now = Date.now(),
  options: { client?: AltlinkClient } = {}
): Promise<ReleasePageData | null> {
  if (!isPageSlugParts(artist, release)) return null;
  const { data, error } = await admin
    .from('releases')
    .select(RELEASE_COLUMNS)
    .eq('page_slug', `${artist}/${release}`)
    .maybeSingle();
  const row = (error ? null : data) as Row | null;
  if (!row || (await isArtistTakenDown(admin, text(row.artist_id)))) return null;
  return buildReleasePage(admin, row, now, options);
}

/**
 * The team's view of its fan page (#1676): the address when the page has
 * something to show, else null. Someone who may write claims the address the
 * first time; a read-only guest only reads it.
 */
export async function loadFanPageLink(
  admin: Db,
  releaseId: string,
  canWrite: boolean,
  now = Date.now(),
  options: { client?: AltlinkClient } = {}
): Promise<{ url: string | null; lock: ArtistLock | null }> {
  const { data, error } = await admin.from('releases').select(RELEASE_COLUMNS).eq('id', releaseId).maybeSingle();
  const row = (error ? null : data) as Row | null;
  if (!row) return { url: null, lock: null };
  const artist = await loadArtistLock(admin, text(row.artist_id));
  const lock = artist && artist.status !== 'verified' ? artist : null;
  if (lock?.status === 'taken_down' || !(await buildReleasePage(admin, row, now, options))) return { url: null, lock };
  return { lock, url: canWrite ? await ensureReleasePageUrl(admin, releaseId) : await readReleasePageUrl(admin, releaseId) };
}

async function buildReleasePage(
  admin: Db,
  row: Row,
  now: number,
  options: { client?: AltlinkClient }
): Promise<ReleasePageData | null> {
  const releaseId = text(row.id);

  const [summaries, smartLink, covers] = await Promise.all([
    listReleaseSongs(admin, releaseId),
    loadSmartLinkRow(admin, releaseId).catch(() => null),
    loadCoverArtUrlMap(admin, [{ id: releaseId, artwork_asset_id: text(row.artwork_asset_id) || null }]).catch(
      () => new Map<string, string>()
    ),
  ]);
  const songs = summaries ?? [];

  // Every song's sale in one read. A song is for sale only when it is on, has
  // a file to sell and a payout account to pay (the buy page's own rule).
  const sales = new Map<string, Row>();
  if (songs.length) {
    const { data: saleRows } = await admin
      .from(SONG_SALES_TABLE)
      .select('song_id,buy_token,price_kobo,status,subaccount_code')
      .in(
        'song_id',
        songs.map((song) => song.id)
      );
    for (const sale of (saleRows ?? []) as Row[]) sales.set(text(sale.song_id), sale);
  }

  const pageSongs: PageSong[] = songs
    .filter((song) => song.file)
    .map((song) => {
      const sale = sales.get(song.id);
      const onSale = Boolean(sale && sale.status === 'on' && text(sale.subaccount_code) && text(sale.buy_token));
      return {
        title: song.title,
        durationSeconds: song.file?.durationSeconds ?? null,
        buyToken: onSale ? text(sale!.buy_token) : null,
        totalKobo: onSale ? chargeForPrice(Number(sale!.price_kobo) || 0).totalKobo : null,
      };
    });

  const live = smartLink && smartLink.url && smartLink.status !== 'failed' && smartLink.status !== 'pending';
  const smartLinkUrl = live && /^https:\/\//.test(smartLink!.url as string) ? (smartLink!.url as string) : null;
  const saved = Array.isArray(smartLink?.platforms) ? (smartLink!.platforms as SmartLinkPlatform[]) : [];
  let stores = storeRows(saved);
  // A live link with no stores saved yet (#1645): ask Altlink once, at most
  // every 10 minutes per link on this server, so fans never trigger a burst.
  if (smartLinkUrl && !saved.length && smartLink?.altlink_link_id && shouldAskAltlink(smartLink.altlink_link_id, now)) {
    const client = options.client ?? (isAltlinkConfigured() ? createAltlinkClient() : null);
    if (client) stores = storeRows(await refreshLinkPlatforms(admin, smartLink, client));
  }
  if (!hasReleasePageContent({ songs: pageSongs, stores, smartLinkUrl })) return null;

  // The rollout's own cover first; else the colour of its first song's project.
  const coverUrl = covers.get(releaseId) ?? null;
  const firstWithRecord = songs.find((song) => song.recordId);
  const cover = coverUrl
    ? { url: coverUrl, color: BUY_COVER_FALLBACK_COLOR }
    : firstWithRecord
      ? await songCover(admin, firstWithRecord).catch(() => ({ url: null, color: BUY_COVER_FALLBACK_COLOR }))
      : { url: null, color: BUY_COVER_FALLBACK_COLOR };

  const releaseDate = text(row.release_date) || null;
  return {
    title: text(row.title),
    artistName: text(row.artist_name),
    releaseDate,
    phase: releasePhase(releaseDate, now),
    cover,
    songs: pageSongs,
    stores,
    smartLinkUrl,
  };
}

const UNIQUE_VIOLATION = '23505';
const MAX_ATTEMPTS = 20;

/**
 * The rollout's page address, claimed the first time it is asked for and kept.
 * A taken address moves on to -2, -3. Safe to run twice at once: the write only
 * lands while page_slug is still empty, and the stored one is read back after.
 * Returns the full https address, or null if it could not be claimed. A new
 * address waits until the artist is verified (#1853); a claimed one stays.
 */
export async function ensureReleasePageUrl(admin: Db, releaseId: string): Promise<string | null> {
  const read = async () => {
    const { data } = await admin.from('releases').select('title,artist_id,artist_name,page_slug').eq('id', releaseId).maybeSingle();
    return data as Row | null;
  };
  const row = await read();
  if (!row) return null;
  if (text(row.page_slug)) return releasePageUrl(text(row.page_slug));
  const artist = await loadArtistLock(admin, text(row.artist_id));
  if (!artist || !canGoPublic(artist.status, false)) return null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const slug = buildPageSlug(text(row.artist_name), text(row.title), attempt);
    const { data, error } = await admin
      .from('releases')
      .update({ page_slug: slug })
      .eq('id', releaseId)
      .is('page_slug', null)
      .select('page_slug');
    if (error?.code === UNIQUE_VIOLATION) continue;
    if (error) {
      console.error('[release-page] could not claim an address', { releaseId, message: error.message });
      return null;
    }
    if ((data ?? []).length) return releasePageUrl(slug);
    break; // someone else claimed one for this rollout first
  }
  const again = await read();
  return text(again?.page_slug) ? releasePageUrl(text(again?.page_slug)) : null;
}

/** The address if it was already claimed, without claiming one (for read-only viewers). */
export async function readReleasePageUrl(admin: Db, releaseId: string): Promise<string | null> {
  const { data } = await admin.from('releases').select('page_slug').eq('id', releaseId).maybeSingle();
  const slug = text((data as Row | null)?.page_slug);
  return slug ? releasePageUrl(slug) : null;
}
