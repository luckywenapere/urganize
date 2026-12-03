import { NextRequest, NextResponse } from 'next/server';
import { crmContext, isUuid, readBody } from '../../../_shared';
import { addFollowup, loadPerson } from '@/lib/crm/server';
import { cleanDueOn, cleanDueTime, cleanText } from '@/lib/crm/sort';
import { lagosToday } from '@/lib/crm/views';

// POST /api/admin/crm/people/[personId]/followups { title, dueOn, dueTime?, assigneeUserId? } (#1485)

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, { params }: { params: Promise<{ personId: string }> }) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const { personId } = await params;
  if (!isUuid(personId)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const parsed = await readBody(request, 5_000);
  if (!parsed.ok) return parsed.response;
  const { client, me, team } = auth.ctx;
  const title = cleanText(parsed.body.title, 300);
  const dueOn = cleanDueOn(parsed.body.dueOn, lagosToday());
  if (!title || !dueOn) return NextResponse.json({ error: 'Add what to do and a day.' }, { status: 400 });
  const assignee =
    typeof parsed.body.assigneeUserId === 'string' && team.some((member) => member.userId === parsed.body.assigneeUserId)
      ? parsed.body.assigneeUserId
      : me.userId;
  if (!(await loadPerson(client, personId))) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const ok = await addFollowup(client, { personId, title, dueOn, dueTime: cleanDueTime(parsed.body.dueTime), assigneeUserId: assignee, userId: me.userId });
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Could not add it.' }, { status: 500 });
}
