import { NextRequest, NextResponse } from 'next/server';
import { crmContext, isUuid, noStore } from '../../_shared';
import { ensureSummary, loadPeople } from '@/lib/crm/server';

// GET /api/admin/crm/companies/[companyId] — a label or fund on one page:
// the people there, everything said by anyone there, and where things stand (#1485).

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request: NextRequest, { params }: { params: Promise<{ companyId: string }> }) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const { companyId } = await params;
  if (!isUuid(companyId)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const { client, me } = auth.ctx;

  const { data: company } = await client.from('crm_companies').select('id, name, about, created_at').eq('id', companyId).maybeSingle();
  if (!company) return NextResponse.json({ error: 'Not found.' }, { status: 404 });

  const people = (await loadPeople(client)).filter((person) => person.companyId === companyId);
  const ids = people.map((person) => person.id);
  const [notes, followups, summary] = await Promise.all([
    ids.length
      ? client.from('crm_notes').select('id, person_id, author_user_id, source, body, created_at').in('person_id', ids).order('created_at', { ascending: false }).limit(200)
      : Promise.resolve({ data: [] }),
    ids.length
      ? client.from('crm_followups').select('id, person_id, title, due_on, due_time, assignee_user_id, done_at').in('person_id', ids).is('done_at', null).order('due_on').limit(100)
      : Promise.resolve({ data: [] }),
    ensureSummary(client, {
      subject: String((company as { name: string }).name),
      personIds: ids,
      currentSummary: null,
      summaryAt: null,
      lastNoteAt: null,
      actorUserId: me.userId,
      writeTo: null,
    }),
  ]);
  const linked = people.find((person) => person.linkedWorkspaceId);

  return NextResponse.json(
    {
      company,
      people,
      summary: summary.summary,
      linked: linked ? { teamName: linked.linkedTeamName, state: linked.linkedTeamState } : null,
      notes: ((notes.data || []) as Array<Record<string, unknown>>).map((row) => ({
        id: row.id,
        personId: row.person_id,
        authorUserId: row.author_user_id,
        source: row.source,
        body: row.body,
        createdAt: row.created_at,
      })),
      followups: ((followups.data || []) as Array<Record<string, unknown>>).map((row) => ({
        id: row.id,
        personId: row.person_id,
        title: row.title,
        dueOn: row.due_on,
        dueTime: row.due_time,
        assigneeUserId: row.assignee_user_id,
        doneAt: row.done_at,
      })),
    },
    noStore
  );
}
