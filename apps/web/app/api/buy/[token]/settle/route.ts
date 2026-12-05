import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/feedback/server';
import { appBaseUrl, settleSongPurchase } from '@/lib/song-sales-server';

/**
 * The thank-you screen asks whether its payment cleared (#1544). PUBLIC. The
 * webhook may already have settled it; either way the answer is the same, and
 * Paystack itself is asked, so a made-up reference gets nothing.
 */
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const admin = createServiceClient();
  if (!admin) return NextResponse.json({ error: 'Server environment is not configured' }, { status: 500 });
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  const reference = typeof body.reference === 'string' ? body.reference.trim() : '';
  const outcome = await settleSongPurchase(admin, reference, appBaseUrl(new URL(request.url).origin));
  if (outcome.state === 'paid') {
    return NextResponse.json({
      state: 'paid',
      email: outcome.email,
      downloadUrl: `/api/buy/download/${outcome.downloadToken}`,
    });
  }
  if (outcome.state === 'pending') return NextResponse.json({ state: 'pending' });
  if (outcome.state === 'error' && outcome.transient) return NextResponse.json({ state: 'pending' });
  return NextResponse.json({ state: 'failed' });
}
