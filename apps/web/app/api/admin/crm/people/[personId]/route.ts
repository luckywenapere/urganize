import { NextRequest, NextResponse } from 'next/server';
import { crmContext, isUuid, noStore, readBody } from '../../_shared';
import { normalizeEmail, normalizeName, normalizePhone } from '@/lib/person-identity';
import { ensureSummary, loadPerson, loadTeamHealth, moveStage, removePerson, updatePerson, type PersonPatch } from '@/lib/crm/server';
import { cleanAmount, cleanText } from '@/lib/crm/sort';
import { cleanClosedReason, isCrmKind, isCrmSource, isCrmStage, isLeadType } from '@/lib/crm/stages';

// /api/admin/crm/people/[personId] (#1485)
//   GET    the person, their history, follow-ups, company, "where things stand",
//          who introduced them, who they introduced, and their team's health
//   PATCH  { stage, reason?, note? } moves them; any other fields edit them
//   DELETE { confirmName } removes them and every note about them, for good

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

type Params = { params: Promise<{ personId: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const { personId } = await params;
  if (!isUuid(personId)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const { client, me } = auth.ctx;

  const person = await loadPerson(client, personId);
  if (!person) return NextResponse.json({ error: 'Not found.' }, { status: 404 });

  const [notes, followups, colleagues, summary, introducer, introduced, health] = await Promise.all([
    client.from('crm_notes').select('id, author_user_id, source, body, created_at').eq('person_id', personId).order('created_at', { ascending: false }).limit(300),
    client.from('crm_followups').select('id, title, due_on, due_time, assignee_user_id, done_at').eq('person_id', personId).order('due_on', { ascending: true }).limit(100),
    person.companyId
      ? client.from('crm_people').select('id, name, role, stage, kind').eq('company_id', person.companyId).neq('id', personId).limit(20)
      : Promise.resolve({ data: [] }),
    ensureSummary(client, {
      subject: person.name,
      personIds: [personId],
      currentSummary: person.summary,
      summaryAt: person.summaryAt,
      lastNoteAt: person.lastNoteAt,
      actorUserId: me.userId,
      writeTo: { personId },
    }),
    person.introducedByPersonId
      ? client.from('crm_people').select('id, name').eq('id', person.introducedByPersonId).maybeSingle()
      : Promise.resolve({ data: null }),
    client.from('crm_people').select('id, name, stage, kind').eq('introduced_by_person_id', personId).order('created_at', { ascending: true }).limit(50),
    loadTeamHealth(client, [person]),
  ]);

  return NextResponse.json(
    {
      person,
      summary: summary.summary,
      noteCount: summary.noteCount,
      notes: (notes.data || []).map((row) => ({
        id: row.id,
        authorUserId: row.author_user_id,
        source: row.source,
        body: row.body,
        createdAt: row.created_at,
      })),
      followups: (followups.data || []).map((row) => ({
        id: row.id,
        personId,
        title: row.title,
        dueOn: row.due_on,
        dueTime: row.due_time,
        assigneeUserId: row.assignee_user_id,
        doneAt: row.done_at,
      })),
      colleagues: colleagues.data || [],
      introducedBy: introducer.data || null,
      introduced: introduced.data || [],
      health: health[0] || null,
    },
    noStore
  );
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const { personId } = await params;
  if (!isUuid(personId)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const parsed = await readBody(request, 10_000);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;
  const { client, me, team } = auth.ctx;

  if (body.stage !== undefined) {
    if (!isCrmStage(body.stage)) return NextResponse.json({ error: 'Unknown stage.' }, { status: 400 });
    const result = await moveStage(client, {
      personId,
      stage: body.stage,
      reason: cleanClosedReason(body.stage, body.reason),
      note: cleanText(body.note, 500),
      userId: me.userId,
    });
    return result.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: result.error }, { status: 409 });
  }

  const patch: PersonPatch = {};
  if (typeof body.name === 'string') {
    const name = cleanText(body.name, 160);
    if (!name) return NextResponse.json({ error: 'A name is needed.' }, { status: 400 });
    patch.name = name;
  }
  if (body.kind !== undefined) {
    if (!isCrmKind(body.kind)) return NextResponse.json({ error: 'Unknown kind.' }, { status: 400 });
    patch.kind = body.kind;
  }
  if (body.leadType !== undefined) {
    if (body.leadType !== null && !isLeadType(body.leadType)) return NextResponse.json({ error: 'Unknown type.' }, { status: 400 });
    patch.leadType = body.leadType;
  }
  if (body.source !== undefined) {
    if (body.source !== null && !isCrmSource(body.source)) return NextResponse.json({ error: 'Unknown source.' }, { status: 400 });
    patch.source = body.source;
  }
  if (body.introducedByPersonId !== undefined) {
    if (body.introducedByPersonId !== null && !isUuid(body.introducedByPersonId)) return NextResponse.json({ error: 'Pick a person.' }, { status: 400 });
    patch.introducedByPersonId = body.introducedByPersonId;
  }
  if (body.company !== undefined) patch.company = cleanText(body.company, 160);
  if (body.role !== undefined) patch.role = cleanText(body.role, 160);
  if (body.city !== undefined) patch.city = cleanText(body.city, 80);
  if (body.metAt !== undefined) patch.metAt = cleanText(body.metAt, 160);
  if (body.email !== undefined) {
    const email = body.email === '' || body.email === null ? null : normalizeEmail(body.email);
    if (body.email && !email) return NextResponse.json({ error: 'That email does not look right.' }, { status: 400 });
    patch.email = email;
  }
  if (body.phone !== undefined) {
    const phone = body.phone === '' || body.phone === null ? null : normalizePhone(body.phone);
    if (body.phone && !phone) return NextResponse.json({ error: 'That phone number does not look right.' }, { status: 400 });
    patch.phone = phone;
  }
  if (body.amountUsd !== undefined) patch.amountUsd = body.amountUsd === null ? null : cleanAmount(Number(body.amountUsd));
  if (body.ownerUserId !== undefined) {
    if (typeof body.ownerUserId !== 'string' || !team.some((member) => member.userId === body.ownerUserId)) {
      return NextResponse.json({ error: 'Pick someone on the team.' }, { status: 400 });
    }
    patch.ownerUserId = body.ownerUserId;
  }
  const result = await updatePerson(client, personId, patch, me.userId);
  return result.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: result.error }, { status: 400 });
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const { personId } = await params;
  if (!isUuid(personId)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const parsed = await readBody(request, 2_000);
  if (!parsed.ok) return parsed.response;
  const person = await loadPerson(auth.ctx.client, personId);
  if (!person) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  if (normalizeName(parsed.body.confirmName) !== normalizeName(person.name)) {
    return NextResponse.json({ error: `Type ${person.name} to remove them.` }, { status: 400 });
  }
  const removed = await removePerson(auth.ctx.client, personId);
  return removed ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Could not remove them.' }, { status: 500 });
}
