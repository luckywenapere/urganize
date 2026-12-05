import { NextRequest, NextResponse } from 'next/server';
import { readJson, songGate } from '../../_shared';
import { nairaToKobo, validateSongPrice } from '@/lib/song-sales';
import {
  loadPayoutState,
  loadSaleForSong,
  loadSalesSummary,
  saveSale,
  setSaleStatus,
} from '@/lib/song-sales-server';
import { SONG_FILES_TABLE } from '@/lib/songs/server';

// Direct to fan (#1544): a song's sale, as its team sees it. Anyone who can see
// the song can see its sales; changing the price or stopping needs write access.

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ songId: string }> };

function payoutView(payout: Awaited<ReturnType<typeof loadPayoutState>>) {
  if (payout.state === 'none') return { state: 'none' as const };
  return { state: payout.state, bankName: payout.bankName, last4: payout.last4 };
}

export async function GET(request: NextRequest, { params }: Params) {
  const { songId } = await params;
  const gate = await songGate(request, songId, false);
  if ('error' in gate) return gate.error;
  const { admin, userId, song } = gate.context;
  const [sale, payout] = await Promise.all([loadSaleForSong(admin, song.id), loadPayoutState(admin, userId)]);
  const summary = sale ? await loadSalesSummary(admin, sale.id) : null;
  return NextResponse.json({ sale, summary, payout: payoutView(payout) });
}

/** Start selling, or change the price. Body: { price } in naira. */
export async function PUT(request: NextRequest, { params }: Params) {
  const { songId } = await params;
  const gate = await songGate(request, songId, true);
  if ('error' in gate) return gate.error;
  const { admin, userId, song } = gate.context;
  const body = await readJson(request);
  const priceKobo = nairaToKobo(typeof body.price === 'number' || typeof body.price === 'string' ? body.price : '') ?? 0;
  const check = validateSongPrice(priceKobo);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

  const { count } = await admin.from(SONG_FILES_TABLE).select('id', { count: 'exact', head: true }).eq('song_id', song.id);
  if (!count) return NextResponse.json({ error: 'Upload the song first.' }, { status: 409 });

  const saved = await saveSale(admin, { songId: song.id, workspaceId: song.workspaceId, priceKobo, userId });
  if (!saved.ok) return NextResponse.json({ error: saved.error, code: saved.code }, { status: saved.status });
  return NextResponse.json({ sale: saved.sale });
}

/** Stop or start selling again. Body: { status: 'on' | 'off' }. The link stays the same. */
export async function PATCH(request: NextRequest, { params }: Params) {
  const { songId } = await params;
  const gate = await songGate(request, songId, true);
  if ('error' in gate) return gate.error;
  const { admin, song } = gate.context;
  const body = await readJson(request);
  if (body.status !== 'on' && body.status !== 'off') {
    return NextResponse.json({ error: 'Say on or off.' }, { status: 400 });
  }
  const sale = await loadSaleForSong(admin, song.id);
  if (!sale) return NextResponse.json({ error: 'This song is not on sale.' }, { status: 404 });
  if (!(await setSaleStatus(admin, song.id, body.status))) {
    return NextResponse.json({ error: 'Could not change that. Try again.' }, { status: 500 });
  }
  return NextResponse.json({ sale: { ...sale, status: body.status } });
}
