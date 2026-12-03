import { NextRequest, NextResponse } from 'next/server';
import { crmContext, noStore } from '../_shared';
import { loadPeople, loadTeamHealth } from '@/lib/crm/server';

// GET /api/admin/crm/health — paying teams, most at risk first (#1485, mock
// crm-founder-view screen 8). Read from the app; nothing is written.

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  try {
    const teams = await loadTeamHealth(auth.ctx.client, await loadPeople(auth.ctx.client));
    return NextResponse.json({ teams }, noStore);
  } catch (error) {
    console.error('[crm] health failed', error);
    return NextResponse.json({ error: 'Could not load paying teams.' }, { status: 500 });
  }
}
