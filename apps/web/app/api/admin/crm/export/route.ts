import { NextRequest, NextResponse } from 'next/server';
import { crmContext } from '../_shared';
import { toCsv } from '@/lib/crm/csv';
import { loadPeople } from '@/lib/crm/server';
import { CRM_KIND_LABEL, CRM_SOURCE_LABEL, CRM_STAGE_LABEL, LEAD_TYPE_LABEL } from '@/lib/crm/stages';

// GET /api/admin/crm/export — everything, as one CSV: a row per person, with
// every note about them in the last column, newest first (#1485).

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const { client, team } = auth.ctx;
  const people = await loadPeople(client);
  const names = new Map(team.map((member) => [member.userId, member.name]));

  const notesByPerson = new Map<string, string[]>();
  const PAGE = 1000;
  for (let from = 0; from < 100_000; from += PAGE) {
    const { data } = await client.from('crm_notes').select('person_id, author_user_id, body, created_at').order('created_at', { ascending: false }).range(from, from + PAGE - 1);
    const rows = (data || []) as Array<{ person_id: string; author_user_id: string | null; body: string; created_at: string }>;
    for (const row of rows) {
      const list = notesByPerson.get(row.person_id) || [];
      list.push(`${row.created_at.slice(0, 10)} ${row.author_user_id ? names.get(row.author_user_id) || 'Team' : 'App'}: ${row.body.replace(/\s+/g, ' ')}`);
      notesByPerson.set(row.person_id, list);
    }
    if (rows.length < PAGE) break;
  }

  const nameById = new Map(people.map((person) => [person.id, person.name]));
  const csv = toCsv(
    ['Name', 'Kind', 'Type', 'Stage', 'Came from', 'Introduced by', 'Company', 'Role', 'Email', 'Phone', 'City', 'Met at', 'Looked after by', 'Amount (USD)', 'Why closed', 'Created', 'Notes'],
    people.map((person) => [
      person.name,
      CRM_KIND_LABEL[person.kind],
      person.leadType ? LEAD_TYPE_LABEL[person.leadType] : '',
      CRM_STAGE_LABEL[person.stage],
      person.source ? `${CRM_SOURCE_LABEL[person.source]}${person.sourceDetail ? ` (${person.sourceDetail})` : ''}` : '',
      person.introducedByPersonId ? nameById.get(person.introducedByPersonId) || '' : '',
      person.company,
      person.role,
      person.email,
      person.phone,
      person.city,
      person.metAt,
      person.ownerUserId ? names.get(person.ownerUserId) || '' : '',
      person.amountUsd,
      person.closedReason,
      person.createdAt.slice(0, 10),
      (notesByPerson.get(person.id) || []).join(' | '),
    ])
  );
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="urganize-crm-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
