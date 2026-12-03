import { NextRequest, NextResponse } from 'next/server';
import { crmContext, readBody } from '../../_shared';
import { cleanPlanItems } from '@/lib/crm/plan';
import { lagosToday } from '@/lib/crm/views';
import { savePlanItems } from '@/lib/crm/server';

// POST /api/admin/crm/box/commit { items, source } — saves what someone ticked
// on the review list, or the person they picked for "which one?" (#1485).
// Items come from the browser, so cleanPlanItems checks every one again.

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const SOURCES = new Set(['typed', 'pasted_chat', 'pasted_email']);

export async function POST(request: NextRequest) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const parsed = await readBody(request, 400_000);
  if (!parsed.ok) return parsed.response;
  const { client, me, team } = auth.ctx;

  const ids = Array.isArray(parsed.body.items)
    ? parsed.body.items
        .map((item) => (item as { target?: { personId?: unknown } })?.target?.personId)
        .filter((id): id is string => typeof id === 'string')
    : [];
  const { data } = ids.length ? await client.from('crm_people').select('id').in('id', ids) : { data: [] };
  const personIds = new Set(((data || []) as Array<{ id: string }>).map((row) => row.id));

  const items = cleanPlanItems(parsed.body.items, {
    personIds,
    teamIds: new Set(team.map((member) => member.userId)),
    authorUserId: me.userId,
    today: lagosToday(),
  });
  if (!items) return NextResponse.json({ error: 'Pick who each one is first.' }, { status: 400 });
  if (!items.length) return NextResponse.json({ error: 'Nothing was ticked.' }, { status: 400 });
  const source = typeof parsed.body.source === 'string' && SOURCES.has(parsed.body.source) ? (parsed.body.source as 'typed') : 'typed';

  try {
    const save = await savePlanItems(client, { items, author: me, team, source });
    if (typeof parsed.body.inboxId === 'string') {
      await client.from('crm_inbox').update({ resolved_at: new Date().toISOString(), resolved_by: me.userId, resolution: 'saved' }).eq('id', parsed.body.inboxId);
    }
    return NextResponse.json({ status: 'saved', save });
  } catch (error) {
    console.error('[crm] commit failed', error);
    return NextResponse.json({ error: 'Could not save that. Try again.' }, { status: 500 });
  }
}
