import { NextRequest, NextResponse } from 'next/server';
import { crmContext, noStore } from '../_shared';
import { loadWeek } from '@/lib/crm/server';
import { cleanWeekStart } from '@/lib/crm/week';

// GET /api/admin/crm/week?start=<iso> — "This week" for the Monday review
// (#1485, mock crm-founder-view screen 7). Monday to Sunday, Lagos time.

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  try {
    const now = new Date();
    const start = cleanWeekStart(request.nextUrl.searchParams.get('start'), now);
    const week = await loadWeek(auth.ctx.client, start, now);
    return NextResponse.json({ week, me: auth.ctx.me.userId, team: auth.ctx.team.map(({ userId, name }) => ({ userId, name })) }, noStore);
  } catch (error) {
    console.error('[crm] week failed', error);
    return NextResponse.json({ error: 'Could not load this week. Has the newest CRM migration been applied?' }, { status: 500 });
  }
}
