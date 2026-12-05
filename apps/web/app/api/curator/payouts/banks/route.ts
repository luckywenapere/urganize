import { NextRequest, NextResponse } from 'next/server';
import { isPayoutSetupEnabled } from '@/lib/creative-portal';
import { flagOffResponse, requireCuratorUser } from '../../_shared';
import { getNigerianBanks } from '@/lib/pitch-payments-server';

/** Nigerian banks a curator can be paid into, from Paystack, cached daily. */
export async function GET(request: NextRequest) {
  if (!isPayoutSetupEnabled()) return flagOffResponse();

  const auth = await requireCuratorUser(request);
  if ('error' in auth) return auth.error;

  const banks = await getNigerianBanks(auth.adminClient);
  if (!banks || !banks.length) {
    return NextResponse.json(
      { error: 'Could not load the list of banks. Try again in a minute.' },
      { status: 502 }
    );
  }
  return NextResponse.json({ banks });
}
