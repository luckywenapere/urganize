import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedAdmin } from '@/lib/tasks-server';
import { getNigerianBanks } from '@/lib/pitch-payments-server';

/** Nigerian banks anyone selling on Urganize can be paid into (#1544). Cached daily. */
export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedAdmin(request);
  if ('error' in auth) return auth.error ?? NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const banks = await getNigerianBanks(auth.adminClient);
  if (!banks || !banks.length) {
    return NextResponse.json({ error: 'Could not load the list of banks. Try again in a minute.' }, { status: 502 });
  }
  return NextResponse.json({ banks });
}
