// The team CRM over MCP (#1697 follow-up). SERVER-ONLY.
//
// These are NOT Chappi tools and are not in MCP_TOOL_NAMES_ALLOWED: that list
// is what any customer's own assistant can reach, and the CRM holds our leads.
// The route lists and runs these only when the signed-in account is in
// ADMIN_EMAILS. No AI is involved: the caller sends the fields.
//
// Nothing here deletes or merges, and, like the CRM itself, two people are
// never treated as one on a name alone.

import type { Db } from '@/lib/supabase/database';
import { addNote, loadPeople, loadPerson, moveStage, updatePerson } from '@/lib/crm/server';
import { CRM_KINDS, CRM_SOURCES, CRM_STAGES, LEAD_TYPES, isCrmKind, isCrmSource, isCrmStage, isLeadType, stageFitsKind, type CrmKind, type CrmSource, type CrmStage, type LeadType } from '@/lib/crm/stages';
import { normalizeEmail, normalizeName, normalizePhone } from '@/lib/person-identity';

export const CRM_MCP_TOOL_NAMES = ['crm_find', 'crm_log'] as const;

export function isCrmMcpTool(name: string): boolean {
  return (CRM_MCP_TOOL_NAMES as readonly string[]).includes(name);
}

const text = { type: 'string' } as const;

export const CRM_MCP_TOOLS = [
  {
    name: 'crm_find',
    description: 'Admin only. Search the Urganize team CRM by name, company, email or phone.',
    inputSchema: { type: 'object', properties: { query: text }, required: ['query'], additionalProperties: false },
  },
  {
    name: 'crm_log',
    description:
      'Admin only. Save a note about one person in the Urganize team CRM, adding them if they are not there. Send only details you were actually given. If it answers that several people could be them, call again with personId, or isNew for a different person.',
    inputSchema: {
      type: 'object',
      properties: {
        name: text,
        note: { ...text, description: 'What happened and what is next, in plain words.' },
        personId: { ...text, description: 'From crm_find, to add to that person.' },
        isNew: { type: 'boolean', description: 'True when this is a different person from others with the same name.' },
        phone: text,
        email: text,
        company: text,
        role: text,
        city: text,
        kind: { type: 'string', enum: [...CRM_KINDS] },
        leadType: { type: 'string', enum: [...LEAD_TYPES] },
        source: { type: 'string', enum: [...CRM_SOURCES] },
        stage: { type: 'string', enum: [...CRM_STAGES] },
      },
      required: ['name', 'note'],
      additionalProperties: false,
    },
  },
];

export type CrmLogInput = {
  name: string;
  note: string;
  personId: string | null;
  isNew: boolean;
  phone: string | null;
  email: string | null;
  company: string | null;
  role: string | null;
  city: string | null;
  kind: CrmKind | null;
  leadType: LeadType | null;
  source: CrmSource | null;
  stage: CrmStage | null;
};

const clean = (value: unknown, max: number): string | null =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null;

export function parseCrmLog(args: unknown): CrmLogInput | { error: string } {
  const row = (args && typeof args === 'object' ? args : {}) as Record<string, unknown>;
  const name = clean(row.name, 160);
  const note = clean(row.note, 4000);
  if (!name || !note) return { error: 'Send a name and a note.' };
  const phone = clean(row.phone, 40);
  const email = clean(row.email, 200);
  if (phone && !normalizePhone(phone)) return { error: 'That phone number does not look right. Start a foreign number with + and the country code.' };
  if (email && !normalizeEmail(email)) return { error: 'That email does not look right.' };
  return {
    name,
    note,
    personId: clean(row.personId, 40),
    isNew: row.isNew === true,
    phone: phone ? normalizePhone(phone) : null,
    email: email ? normalizeEmail(email) : null,
    company: clean(row.company, 160),
    role: clean(row.role, 160),
    city: clean(row.city, 80),
    kind: isCrmKind(row.kind) ? row.kind : null,
    leadType: isLeadType(row.leadType) ? row.leadType : null,
    source: isCrmSource(row.source) ? row.source : null,
    stage: isCrmStage(row.stage) ? row.stage : null,
  };
}

export type CrmKnown = { id: string; name: string; company: string | null; email: string | null; phone: string | null; stage: CrmStage };

export type CrmPick = { do: 'update'; id: string } | { do: 'create' } | { do: 'ask'; people: CrmKnown[] };

/** Who this note is about: the id given, else the same email or phone, else nobody unless the name is new. */
export function pickCrmPerson(people: readonly CrmKnown[], input: CrmLogInput): CrmPick {
  if (input.personId) return { do: 'update', id: input.personId };
  if (input.isNew) return { do: 'create' };
  const byContact = people.filter(
    (person) =>
      (input.email !== null && normalizeEmail(person.email) === input.email) ||
      (input.phone !== null && normalizePhone(person.phone) === input.phone)
  );
  if (byContact.length === 1) return { do: 'update', id: byContact[0].id };
  if (byContact.length > 1) return { do: 'ask', people: byContact };
  const key = normalizeName(input.name);
  const byName = people.filter((person) => normalizeName(person.name) === key);
  return byName.length ? { do: 'ask', people: byName } : { do: 'create' };
}

export type CrmToolResult = { ok: boolean; summary: string; data?: unknown };

const brief = (person: CrmKnown) => ({ personId: person.id, name: person.name, company: person.company, stage: person.stage, phone: person.phone, email: person.email });

export async function runCrmMcpTool(client: Db, userId: string, name: string, args: unknown): Promise<CrmToolResult> {
  if (name === 'crm_find') {
    const query = clean((args as { query?: unknown } | null)?.query, 120)?.toLowerCase();
    if (!query) return { ok: false, summary: 'Send something to search for.' };
    const found = (await loadPeople(client))
      .filter((person) => [person.name, person.company, person.email, person.phone].some((value) => value?.toLowerCase().includes(query)))
      .slice(0, 20);
    return { ok: true, summary: found.length ? `${found.length} found.` : 'Nobody found.', data: found.map(brief) };
  }

  const input = parseCrmLog(args);
  if ('error' in input) return { ok: false, summary: input.error };

  const pick = pickCrmPerson(await loadPeople(client), input);
  if (pick.do === 'ask') {
    return { ok: false, summary: 'Nothing saved. These could be the same person: send personId, or isNew for someone else.', data: pick.people.map(brief) };
  }

  let personId: string;
  if (pick.do === 'update') {
    personId = pick.id;
    if (!(await loadPerson(client, personId))) return { ok: false, summary: 'That person is gone. Nothing saved.' };
  } else {
    const kind = input.kind ?? 'lead';
    const stage = input.stage && stageFitsKind(kind, input.stage) ? input.stage : 'new';
    const inserted = await client
      .from('crm_people')
      .insert({ name: input.name, name_key: normalizeName(input.name), kind, stage, owner_user_id: userId, created_by: userId, last_note_at: new Date().toISOString() })
      .select('id')
      .single();
    if (inserted.error) return { ok: false, summary: 'Could not add them.' };
    personId = String((inserted.data as { id: string }).id);
  }

  await addNote(client, { personId, authorUserId: userId, body: input.note });

  // Only what was sent is written, so nothing already on their page is blanked.
  const saved = await updatePerson(
    client,
    personId,
    {
      ...(input.kind ? { kind: input.kind } : {}),
      ...(input.leadType ? { leadType: input.leadType } : {}),
      ...(input.source ? { source: input.source } : {}),
      ...(input.phone ? { phone: input.phone } : {}),
      ...(input.email ? { email: input.email } : {}),
      ...(input.company ? { company: input.company } : {}),
      ...(input.role ? { role: input.role } : {}),
      ...(input.city ? { city: input.city } : {}),
    },
    userId
  );
  if (!saved.ok) return { ok: false, summary: `The note is saved, but not the details: ${saved.error}`, data: { personId } };

  if (pick.do === 'update' && input.stage) {
    const moved = await moveStage(client, { personId, stage: input.stage, reason: null, note: null, userId });
    if (!moved.ok) return { ok: false, summary: `The note is saved, but not the stage: ${moved.error}`, data: { personId } };
  }

  return { ok: true, summary: `${pick.do === 'create' ? 'Added' : 'Updated'} ${input.name} in the CRM.`, data: { personId } };
}
