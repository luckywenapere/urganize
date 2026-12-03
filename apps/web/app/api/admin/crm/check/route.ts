import { NextRequest, NextResponse } from 'next/server';
import { crmContext, isUuid, noStore, readBody } from '../_shared';
import { normalizeName } from '@/lib/person-identity';
import { addNote, dismissPair, loadDismissedPairs, loadPeople, mergePeople, runBox } from '@/lib/crm/server';
import { cleanText } from '@/lib/crm/sort';
import { isCrmKind } from '@/lib/crm/stages';
import { findDuplicates } from '@/lib/crm/views';

// /api/admin/crm/check — "To check" (#1485): notes it would not save on its
// own, and people who look like the same person twice. Nothing here changes
// anyone until someone on the team chooses.
//
// POST actions:
//   { action: 'ignore', id }
//   { action: 'pick', id, personId }            save the note to that person
//   { action: 'new_person', id, name, kind? }   make them, then save the note
//   { action: 'retry', id }                     run the box again (AI was down)
//   { action: 'merge', keepId, dropId }
//   { action: 'not_same', a, b }

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const { client } = auth.ctx;
  const [inbox, people, dismissed] = await Promise.all([
    client.from('crm_inbox').select('id, author_user_id, source, body, reason, detail, created_at').is('resolved_at', null).order('created_at', { ascending: false }).limit(100),
    loadPeople(client),
    loadDismissedPairs(client),
  ]);
  const byId = new Map(people.map((person) => [person.id, person]));
  const noteCounts = new Map<string, number>();
  const pairs = findDuplicates(people, dismissed).slice(0, 30);
  const pairIds = Array.from(new Set(pairs.flatMap((pair) => [pair.a, pair.b])));
  if (pairIds.length) {
    const { data } = await client.from('crm_notes').select('person_id').in('person_id', pairIds).limit(5000);
    for (const row of (data || []) as Array<{ person_id: string }>) noteCounts.set(row.person_id, (noteCounts.get(row.person_id) || 0) + 1);
  }
  return NextResponse.json(
    {
      inbox: (inbox.data || []).map((row) => ({
        id: row.id,
        authorUserId: row.author_user_id,
        source: row.source,
        body: row.body,
        reason: row.reason,
        detail: row.detail,
        createdAt: row.created_at,
      })),
      pairs: pairs
        .map((pair) => ({
          why: pair.why,
          people: [pair.a, pair.b].map((id) => byId.get(id)).filter(Boolean).map((person) => ({ ...person!, noteCount: noteCounts.get(person!.id) || 0 })),
        }))
        .filter((pair) => pair.people.length === 2),
    },
    noStore
  );
}

export async function POST(request: NextRequest) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const parsed = await readBody(request, 5_000);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;
  const { client, me, team } = auth.ctx;

  if (body.action === 'merge') {
    if (!isUuid(body.keepId) || !isUuid(body.dropId)) return NextResponse.json({ error: 'Pick two people.' }, { status: 400 });
    const result = await mergePeople(client, body.keepId, body.dropId, me.userId);
    return result.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: result.error }, { status: 409 });
  }
  if (body.action === 'not_same') {
    if (!isUuid(body.a) || !isUuid(body.b)) return NextResponse.json({ error: 'Pick two people.' }, { status: 400 });
    await dismissPair(client, body.a, body.b, me.userId);
    return NextResponse.json({ ok: true });
  }

  if (!isUuid(body.id)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const { data: row } = await client.from('crm_inbox').select('id, body, source, resolved_at').eq('id', body.id).maybeSingle();
  if (!row || row.resolved_at) return NextResponse.json({ error: 'Someone sorted this already.' }, { status: 409 });

  // Claim it, so two people sorting the same note save it once.
  const resolve = async (resolution: string) => {
    const claim = await client
      .from('crm_inbox')
      .update({ resolved_at: new Date().toISOString(), resolved_by: me.userId, resolution })
      .eq('id', row.id)
      .is('resolved_at', null)
      .select('id');
    return Boolean(claim.data?.length);
  };
  const source = row.source === 'pasted_chat' || row.source === 'pasted_email' ? row.source : 'typed';

  if (body.action === 'ignore') {
    return (await resolve('ignored')) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Someone sorted this already.' }, { status: 409 });
  }
  if (body.action === 'pick') {
    if (!isUuid(body.personId)) return NextResponse.json({ error: 'Pick a person.' }, { status: 400 });
    const { data: person } = await client.from('crm_people').select('id').eq('id', body.personId).maybeSingle();
    if (!person) return NextResponse.json({ error: 'That person is gone.' }, { status: 404 });
    if (!(await resolve('picked'))) return NextResponse.json({ error: 'Someone sorted this already.' }, { status: 409 });
    await addNote(client, { personId: body.personId, authorUserId: me.userId, body: String(row.body), source: source as 'typed' });
    return NextResponse.json({ ok: true, personId: body.personId });
  }
  if (body.action === 'new_person') {
    const name = cleanText(body.name, 160);
    if (!name) return NextResponse.json({ error: 'Add their name.' }, { status: 400 });
    if (!(await resolve('new_person'))) return NextResponse.json({ error: 'Someone sorted this already.' }, { status: 409 });
    const kind = isCrmKind(body.kind) ? body.kind : 'lead';
    const inserted = await client
      .from('crm_people')
      .insert({ name, name_key: normalizeName(name), kind, stage: 'new', owner_user_id: me.userId, created_by: me.userId, last_note_at: new Date().toISOString() })
      .select('id')
      .single();
    if (inserted.error) return NextResponse.json({ error: 'Could not add them.' }, { status: 500 });
    const personId = String((inserted.data as { id: string }).id);
    await addNote(client, { personId, authorUserId: me.userId, body: String(row.body), source: source as 'typed' });
    return NextResponse.json({ ok: true, personId });
  }
  if (body.action === 'retry') {
    if (!(await resolve('retried'))) return NextResponse.json({ error: 'Someone sorted this already.' }, { status: 409 });
    try {
      const result = await runBox(client, { text: String(row.body), author: me, team });
      return NextResponse.json(result);
    } catch {
      await client.from('crm_inbox').update({ resolved_at: null, resolved_by: null, resolution: null }).eq('id', row.id);
      return NextResponse.json({ error: 'Still could not read it. It stays here.' }, { status: 502 });
    }
  }
  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
