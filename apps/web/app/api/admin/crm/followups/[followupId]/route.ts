import { NextRequest, NextResponse } from 'next/server';
import { crmContext, isUuid, readBody } from '../../_shared';
import { updateFollowup } from '@/lib/crm/server';
import { cleanDueOn, cleanDueTime } from '@/lib/crm/sort';
import { lagosToday } from '@/lib/crm/views';

// PATCH /api/admin/crm/followups/[followupId] { done?, dueOn?, dueTime?, assigneeUserId? } (#1485)
// Done ticks it off (and notes it on their history). A new assignee gets a push.

export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ followupId: string }> }) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const { followupId } = await params;
  if (!isUuid(followupId)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const parsed = await readBody(request, 2_000);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;
  const { client, me, team } = auth.ctx;

  let dueOn: string | undefined;
  if (body.dueOn !== undefined) {
    const clean = cleanDueOn(body.dueOn, lagosToday());
    if (!clean) return NextResponse.json({ error: 'Pick a day.' }, { status: 400 });
    dueOn = clean;
  }
  let assigneeUserId: string | undefined;
  if (body.assigneeUserId !== undefined) {
    if (typeof body.assigneeUserId !== 'string' || !team.some((member) => member.userId === body.assigneeUserId)) {
      return NextResponse.json({ error: 'Pick someone on the team.' }, { status: 400 });
    }
    assigneeUserId = body.assigneeUserId;
  }
  const result = await updateFollowup(client, {
    id: followupId,
    userId: me.userId,
    done: typeof body.done === 'boolean' ? body.done : undefined,
    dueOn,
    dueTime: body.dueTime !== undefined ? cleanDueTime(body.dueTime) : undefined,
    assigneeUserId,
  });
  return result.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: result.error }, { status: 400 });
}
