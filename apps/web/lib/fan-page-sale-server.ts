// The team's view of what a drop sells (#1805). Service-role reads: the caller
// checks access first (app/api/releases/[releaseId]/fan-page/route.ts).

import type { Db } from '@/lib/supabase/database';
import { loadCoverArtUrlMap } from '@/lib/cover-art';
import { saleState, type FanPagePayload, type FanPageSong } from '@/lib/fan-page-sale';
import { releasePhase } from '@/lib/release-page';
import { SONG_PURCHASES_TABLE, SONG_SALES_TABLE, loadPayoutState } from '@/lib/song-sales-server';
import { listReleaseSongs } from '@/lib/songs/server';

type Row = Record<string, unknown>;
const text = (value: unknown): string => (typeof value === 'string' ? value : value == null ? '' : String(value));

export async function loadFanPageSale(
  admin: Db,
  releaseId: string,
  userId: string,
  now = Date.now()
): Promise<Omit<FanPagePayload, 'url' | 'canWrite' | 'lock'>> {
  const [release, songs, payout] = await Promise.all([
    admin.from('releases').select('id,release_type,release_date,artwork_asset_id').eq('id', releaseId).maybeSingle(),
    listReleaseSongs(admin, releaseId),
    loadPayoutState(admin, userId),
  ]);
  if (release.error || !release.data || !songs) throw new Error('could not read the songs of the drop');
  const row = release.data as Row;

  const sales = new Map<string, Row>();
  if (songs.length) {
    const { data, error } = await admin
      .from(SONG_SALES_TABLE)
      .select('id,song_id,price_kobo,status,subaccount_code')
      .in('song_id', songs.map((song) => song.id));
    if (error) throw new Error('could not read the sales of the drop');
    for (const sale of (data ?? []) as Row[]) sales.set(text(sale.song_id), sale);
  }

  const [covers, rows] = await Promise.all([
    loadCoverArtUrlMap(admin, [{ id: releaseId, artwork_asset_id: text(row.artwork_asset_id) || null }]).catch(
      () => new Map<string, string>()
    ),
    Promise.all(
      songs.map(async (song): Promise<FanPageSong> => {
        const sale = sales.get(song.id) ?? null;
        let sold = 0;
        if (sale) {
          const { count, error } = await admin
            .from(SONG_PURCHASES_TABLE)
            .select('id', { count: 'exact', head: true })
            .eq('sale_id', text(sale.id))
            .eq('status', 'paid');
          // A failed count must not read as "0 sold".
          if (error) throw new Error('could not count the sales of the drop');
          sold = count ?? 0;
        }
        return {
          id: song.id,
          title: song.title,
          file: song.file ? { fileName: song.file.fileName, durationSeconds: song.file.durationSeconds } : null,
          priceKobo: sale ? Number(sale.price_kobo) || 0 : null,
          state: saleState(
            sale ? { status: sale.status === 'off' ? 'off' : 'on', hasBank: Boolean(text(sale.subaccount_code)) } : null,
            Boolean(song.file)
          ),
          sold,
        };
      })
    ),
  ]);

  return {
    out: releasePhase(text(row.release_date) || null, now) === 'out',
    bankReview: payout.state === 'needs_review',
    releaseType: text(row.release_type) || 'single',
    coverUrl: covers.get(releaseId) ?? null,
    songs: rows,
  };
}
