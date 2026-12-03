import { NextRequest, NextResponse } from 'next/server';
import { crmContext, readBody } from '../_shared';
import { normalizeName } from '@/lib/person-identity';
import { readImport, splitImport } from '@/lib/crm/csv';
import { loadPeople } from '@/lib/crm/server';

// POST /api/admin/crm/import { csv, commit } — bring in a list (#1485).
// Without commit it only reads the file and says what would happen. With
// commit, new people come in as New leads looked after by whoever imported
// them; people already in the CRM (same email or phone) get a note, not a copy.

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_CSV_BYTES = 3_000_000;
const INSERT_CHUNK = 200;

export async function POST(request: NextRequest) {
  const auth = await crmContext(request);
  if (!auth.ok) return auth.response;
  const parsed = await readBody(request, MAX_CSV_BYTES + 1000);
  if (!parsed.ok) return parsed.response;
  const { client, me } = auth.ctx;
  const csv = typeof parsed.body.csv === 'string' ? parsed.body.csv : '';
  const reading = readImport(csv);
  if (!reading) return NextResponse.json({ error: 'No name column found. It needs a Name, or First Name and Last Name.' }, { status: 400 });

  const people = await loadPeople(client);
  const split = splitImport(reading.rows, people);
  const preview = {
    matched: reading.matched,
    rows: reading.rows.length,
    fresh: split.fresh.length,
    existing: split.existing.length,
    skippedNoName: reading.skippedNoName,
    truncated: reading.truncated,
  };
  if (parsed.body.commit !== true) return NextResponse.json({ preview });

  const nowIso = new Date().toISOString();
  const companyIds = new Map<string, string>();
  const companyNames = Array.from(new Set(split.fresh.map((row) => row.company).filter((name): name is string => Boolean(name))));
  for (const name of companyNames) {
    const key = normalizeName(name);
    const found = await client.from('crm_companies').select('id').eq('name_key', key).maybeSingle();
    if (found.data) companyIds.set(key, String((found.data as { id: string }).id));
    else {
      const made = await client.from('crm_companies').insert({ name, name_key: key, created_by: me.userId }).select('id').single();
      if (made.data) companyIds.set(key, String((made.data as { id: string }).id));
    }
  }

  let added = 0;
  for (let start = 0; start < split.fresh.length; start += INSERT_CHUNK) {
    const chunk = split.fresh.slice(start, start + INSERT_CHUNK);
    const inserted = await client
      .from('crm_people')
      .insert(
        chunk.map((row) => ({
          name: row.name,
          name_key: normalizeName(row.name),
          kind: 'lead',
          stage: 'new',
          company_id: row.company ? companyIds.get(normalizeName(row.company)) || null : null,
          role: row.position,
          email: row.email,
          phone: row.phone,
          city: row.city,
          owner_user_id: me.userId,
          created_by: me.userId,
        }))
      )
      .select('id');
    if (inserted.error) return NextResponse.json({ error: `Stopped after ${added} people: ${inserted.error.message}` }, { status: 500 });
    const ids = (inserted.data || []) as Array<{ id: string }>;
    added += ids.length;
    const notes = ids.map((row, index) => ({
      person_id: row.id,
      author_user_id: me.userId,
      source: 'import',
      body: `Brought in from a list${chunk[index].position ? `. ${chunk[index].position}` : ''}${chunk[index].company ? ` at ${chunk[index].company}` : ''}.`,
      created_at: nowIso,
    }));
    if (notes.length) await client.from('crm_notes').insert(notes);
  }

  const existingNotes = split.existing.map(({ row, personId }) => ({
    person_id: personId,
    author_user_id: me.userId,
    source: 'import',
    body: `In an imported list${row.position ? `: ${row.position}` : ''}${row.company ? ` at ${row.company}` : ''}.`,
  }));
  for (let start = 0; start < existingNotes.length; start += INSERT_CHUNK) {
    await client.from('crm_notes').insert(existingNotes.slice(start, start + INSERT_CHUNK));
  }

  return NextResponse.json({ preview, added, addedTo: split.existing.length });
}
