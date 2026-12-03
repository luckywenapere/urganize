import { NextRequest, NextResponse } from 'next/server';
import { isCreativeReference } from '@/lib/creative-portal';
import { settleCreativeCheckout } from '@/lib/creative-portal-server';
import { flagOffResponse, isCreativeJobsEnabled, requireTeamUser } from '../../_shared';

// POST /api/creatives/checkout/verify  { reference }
//
// The page the team lands on after Paystack calls this, so a paid job shows as
// paid at once instead of waiting for the webhook. Both end in the same
// settle, which asks Paystack itself and is safe to run twice. Any signed-in
// team user may ask, because the answer is only "paid or not" and the work is
// keyed on a reference they would need to have been given.

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!isCreativeJobsEnabled()) return flagOffResponse();
  const auth = await requireTeamUser(request);
  if ('error' in auth && auth.error) return auth.error;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const reference = typeof body.reference === 'string' ? body.reference.trim() : '';
  if (!isCreativeReference(reference)) return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });

  const outcome = await settleCreativeCheckout(auth.adminClient, reference, 'callback');
  if (outcome.state === 'error') {
    return NextResponse.json({ error: 'We could not confirm the payment yet. Refresh in a minute.' }, { status: 502 });
  }
  return NextResponse.json({ state: outcome.state });
}
