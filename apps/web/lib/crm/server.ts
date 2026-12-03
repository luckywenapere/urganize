// The team CRM's database and AI calls (#1485). Server only.
//
// Every function here takes the service-role client from a route that has
// already passed verifyAdmin. Decisions live in the pure files beside this one
// (read, sort, plan, views, csv, ask); this file only reads, writes and calls.

import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isAiConfigured, type AiJsonSchema } from '@/lib/ai/provider';
import { legacyModelFor } from '@/lib/ai/model-router';
import { generateRoutedStructuredOutput } from '@/lib/ai/routed';
import { recordRequestUsage } from '@/lib/ai/usage-log-server';
import { createUsageCollector } from '@/lib/credits/embedded';
import { normalizeName, normalizePhone } from '@/lib/person-identity';
import { sendPushToUsers } from '@/lib/push-server';
import { getTeamAccessForUser } from '@/lib/team-billing-server';
import { readRunwaySettings } from '@/lib/admin-runway-server';
import {
  buildAnswerMessages,
  buildSummaryMessages,
  CRM_ANSWER_SCHEMA,
  CRM_SUMMARY_SCHEMA,
  fallbackAnswer,
  parseAnswer,
  parseSummary,
  type AskNote,
  type CrmAnswer,
} from './ask';
import { buildCrmPlan, findCandidates, peopleNamed, type CrmPlan, type KnownPerson, type PlanItem } from './plan';
import { readCrmInput, type CrmReading, type CrmTeammate } from './read';
import { buildDraftMessages, CRM_DRAFT_SCHEMA, parseDraft, type DraftChannel } from './draft';
import { buildCrmSortMessages, CRM_SORT_SCHEMA, parseCrmSort } from './sort';
import { isCrmKind, isCrmSource, isCrmStage, isLeadType, isOpenStage, stageFitsKind, stageForKindChange, CRM_STAGE_LABEL, type CrmKind, type CrmSource, type CrmStage, type LeadType } from './stages';
import { resolveSourceLink } from '@/lib/source-links';
import { joinedNote, planAppUsers, type AppTeam } from './app-users';
import { feedbackIdentity, feedbackNote, waitlistLeadType, waitlistName, waitlistNote, wantsCallFollowup, type FeedbackEntry, type WaitlistEntry } from './inflow';
import { resolveAdminTeamAccess } from '@/lib/admin-team-access';
import { addDays, biggestDrop, funnel, payingBySource, quietLeads, weekNumbers, type Drop, type FunnelStep, type WeekMove, type WeekNumbers, type WeekPerson } from './week';
import { byRisk, teamHealth, type TeamHealth } from './health';
import { getTier, isPricingTierId } from '@urganize/pricing';
import { autoStageFor, lagosToday, lagosWeekday, readRound, type RoundSettings } from './views';

export const ROUND_SETTINGS_KEY = 'crm_round';
const AI_TIMEOUT_MS = 25_000;
const PEOPLE_LIMIT = 5000;
const DAY_MS = 24 * 60 * 60 * 1000;

// ── Rows ─────────────────────────────────────────────────────────────────────

export type CrmPersonRow = {
  id: string;
  name: string;
  kind: CrmKind;
  stage: CrmStage;
  lead_type: LeadType | null;
  source: string | null;
  source_detail: string | null;
  introduced_by_person_id: string | null;
  company_id: string | null;
  role: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  met_at: string | null;
  owner_user_id: string | null;
  amount_usd: number | null;
  closed_reason: string | null;
  closed_note: string | null;
  summary: string | null;
  summary_at: string | null;
  last_note_at: string | null;
  linked_workspace_id: string | null;
  linked_team_name: string | null;
  linked_team_state: string | null;
  linked_checked_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

const PERSON_COLUMNS =
  'id, name, kind, stage, lead_type, source, source_detail, introduced_by_person_id, company_id, role, email, phone, city, met_at, owner_user_id, amount_usd, closed_reason, closed_note, summary, summary_at, last_note_at, linked_workspace_id, linked_team_name, linked_team_state, linked_checked_at, created_by, created_at, updated_at';

export type CrmPerson = {
  id: string;
  name: string;
  kind: CrmKind;
  stage: CrmStage;
  leadType: LeadType | null;
  source: CrmSource | null;
  sourceDetail: string | null;
  introducedByPersonId: string | null;
  companyId: string | null;
  company: string | null;
  role: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  metAt: string | null;
  ownerUserId: string | null;
  amountUsd: number | null;
  closedReason: string | null;
  closedNote: string | null;
  summary: string | null;
  summaryAt: string | null;
  lastNoteAt: string | null;
  linkedWorkspaceId: string | null;
  linkedTeamName: string | null;
  linkedTeamState: string | null;
  linkedCheckedAt: string | null;
  createdAt: string;
};

export type CrmNote = {
  id: string;
  personId: string;
  authorUserId: string | null;
  source: string;
  body: string;
  createdAt: string;
};

export type CrmFollowup = {
  id: string;
  personId: string;
  title: string;
  dueOn: string;
  dueTime: string | null;
  assigneeUserId: string;
  doneAt: string | null;
};

function toPerson(row: CrmPersonRow, companies: Map<string, string>): CrmPerson {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    stage: row.stage,
    leadType: row.kind === 'lead' && isLeadType(row.lead_type) ? row.lead_type : null,
    source: isCrmSource(row.source) ? row.source : null,
    sourceDetail: row.source_detail,
    introducedByPersonId: row.introduced_by_person_id,
    companyId: row.company_id,
    company: row.company_id ? companies.get(row.company_id) || null : null,
    role: row.role,
    email: row.email,
    phone: row.phone,
    city: row.city,
    metAt: row.met_at,
    ownerUserId: row.owner_user_id,
    amountUsd: row.amount_usd === null ? null : Number(row.amount_usd),
    closedReason: row.closed_reason,
    closedNote: row.closed_note,
    summary: row.summary,
    summaryAt: row.summary_at,
    lastNoteAt: row.last_note_at,
    linkedWorkspaceId: row.linked_workspace_id,
    linkedTeamName: row.linked_team_name,
    linkedTeamState: row.linked_team_state,
    linkedCheckedAt: row.linked_checked_at,
    createdAt: row.created_at,
  };
}

function toNote(row: Record<string, unknown>): CrmNote {
  return {
    id: String(row.id),
    personId: String(row.person_id),
    authorUserId: (row.author_user_id as string | null) ?? null,
    source: String(row.source),
    body: String(row.body),
    createdAt: String(row.created_at),
  };
}

function toFollowup(row: Record<string, unknown>): CrmFollowup {
  return {
    id: String(row.id),
    personId: String(row.person_id),
    title: String(row.title),
    dueOn: String(row.due_on),
    dueTime: (row.due_time as string | null) ?? null,
    assigneeUserId: String(row.assignee_user_id),
    doneAt: (row.done_at as string | null) ?? null,
  };
}

// ── The team ─────────────────────────────────────────────────────────────────

export type CrmTeamMember = CrmTeammate & { email: string };

/** Everyone with Admin access who has an account, by first name. */
export async function loadCrmTeam(client: SupabaseClient, adminEmails: string[]): Promise<CrmTeamMember[]> {
  if (!adminEmails.length) return [];
  const { data } = await client.from('profiles').select('id, name, email').in('email', adminEmails);
  const rows = (data || []) as Array<{ id: string; name: string | null; email: string | null }>;
  return rows
    .filter((row) => row.email)
    .map((row) => ({
      userId: row.id,
      name: (row.name || '').trim() || String(row.email).split('@')[0],
      email: String(row.email).toLowerCase(),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// ── People ───────────────────────────────────────────────────────────────────

async function loadCompanies(client: SupabaseClient, ids?: string[]): Promise<Map<string, string>> {
  let query = client.from('crm_companies').select('id, name');
  if (ids) {
    if (!ids.length) return new Map();
    query = query.in('id', ids);
  }
  const { data } = await query.limit(PEOPLE_LIMIT);
  return new Map(((data || []) as Array<{ id: string; name: string }>).map((row) => [row.id, row.name]));
}

export async function loadPeople(client: SupabaseClient): Promise<CrmPerson[]> {
  const [{ data, error }, companies] = await Promise.all([
    client.from('crm_people').select(PERSON_COLUMNS).order('updated_at', { ascending: false }).limit(PEOPLE_LIMIT),
    loadCompanies(client),
  ]);
  if (error) throw new Error(error.message);
  return ((data || []) as CrmPersonRow[]).map((row) => toPerson(row, companies));
}

export async function loadPerson(client: SupabaseClient, id: string): Promise<CrmPerson | null> {
  const { data } = await client.from('crm_people').select(PERSON_COLUMNS).eq('id', id).maybeSingle();
  if (!data) return null;
  const row = data as CrmPersonRow;
  const companies = await loadCompanies(client, row.company_id ? [row.company_id] : []);
  return toPerson(row, companies);
}

export function asKnown(people: CrmPerson[]): KnownPerson[] {
  return people.map((person) => ({
    id: person.id,
    name: person.name,
    company: person.company,
    kind: person.kind,
    stage: person.stage,
    email: person.email,
    phone: person.phone,
  }));
}

export async function loadOpenFollowups(client: SupabaseClient): Promise<CrmFollowup[]> {
  const { data } = await client
    .from('crm_followups')
    .select('id, person_id, title, due_on, due_time, assignee_user_id, done_at')
    .is('done_at', null)
    .order('due_on', { ascending: true })
    .limit(2000);
  return ((data || []) as Record<string, unknown>[]).map(toFollowup);
}

async function findOrMakeCompany(client: SupabaseClient, name: string | null, userId: string, created: string[]): Promise<string | null> {
  const clean = (name || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  if (!clean) return null;
  const key = normalizeName(clean);
  const existing = await client.from('crm_companies').select('id').eq('name_key', key).maybeSingle();
  if (existing.data) return String((existing.data as { id: string }).id);
  const inserted = await client.from('crm_companies').insert({ name: clean, name_key: key, created_by: userId }).select('id').single();
  if (inserted.error) {
    // Someone made it a moment ago.
    const again = await client.from('crm_companies').select('id').eq('name_key', key).maybeSingle();
    return again.data ? String((again.data as { id: string }).id) : null;
  }
  const id = String((inserted.data as { id: string }).id);
  created.push(id);
  return id;
}

// ── AI ───────────────────────────────────────────────────────────────────────

async function callCrmAi<T>(
  client: SupabaseClient,
  input: {
    actorUserId: string;
    messages: { role: 'system' | 'user'; content: string }[];
    schema: { name: string; schema: unknown };
    parse: (raw: string) => T | null;
    maxOutputTokens: number;
  }
): Promise<T | null> {
  if (!isAiConfigured()) return null;
  const collector = createUsageCollector(legacyModelFor('crm') ?? null);
  try {
    return await generateRoutedStructuredOutput({
      surface: 'crm',
      messages: input.messages,
      jsonSchema: input.schema as AiJsonSchema,
      timeoutMs: AI_TIMEOUT_MS,
      maxRetries: 1,
      maxOutputTokens: input.maxOutputTokens,
      onUsage: collector.onUsage,
      onFailure: collector.onFailure,
      parse: input.parse,
      invalidFormatMessage: 'AI answered in a shape we could not read.',
    });
  } catch {
    return null;
  } finally {
    await recordRequestUsage(client, {
      context: {
        requestId: `crm:${randomUUID()}`,
        feature: 'crm',
        workspaceId: null,
        ownerUserId: null,
        actorUserId: input.actorUserId,
        releaseId: null,
      },
      calls: collector.calls,
      failures: collector.failures,
      creditsCharged: 0,
    });
  }
}

// ── The box ──────────────────────────────────────────────────────────────────

export type BoxResult =
  | { status: 'saved'; save: SavedSummary }
  | { status: 'review'; mode: CrmReading['mode']; messageCount: number; items: PlanItem[]; options: Record<string, OptionPerson> }
  | { status: 'check'; reason: 'no_name' | 'newsletter' | 'ai_down'; inboxId: string }
  | { status: 'answer'; answer: CrmAnswer; people: OptionPerson[]; byAi: boolean };

export type OptionPerson = { id: string; name: string; company: string | null; kind: CrmKind; stage: CrmStage; ownerUserId: string | null; lastNoteAt: string | null };

const asOption = (person: CrmPerson): OptionPerson => ({
  id: person.id,
  name: person.name,
  company: person.company,
  kind: person.kind,
  stage: person.stage,
  ownerUserId: person.ownerUserId,
  lastNoteAt: person.lastNoteAt,
});

function sourceFor(mode: CrmReading['mode']): 'typed' | 'pasted_chat' | 'pasted_email' {
  return mode === 'chat' ? 'pasted_chat' : mode === 'email' ? 'pasted_email' : 'typed';
}

async function toInbox(
  client: SupabaseClient,
  input: { authorUserId: string; source: string; body: string; reason: 'no_name' | 'newsletter' | 'ai_down' | 'unsure'; detail?: string }
): Promise<string> {
  const { data, error } = await client
    .from('crm_inbox')
    .insert({ author_user_id: input.authorUserId, source: input.source, body: input.body, reason: input.reason, detail: input.detail ?? null })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return String((data as { id: string }).id);
}

/** Write a note, paste a chat or an email, or ask: one call for the box. */
export async function runBox(
  client: SupabaseClient,
  input: { text: string; author: CrmTeamMember; team: CrmTeamMember[]; now?: Date }
): Promise<BoxResult> {
  const now = input.now ?? new Date();
  const reading = readCrmInput(input.text);
  const people = await loadPeople(client);

  if (reading.mode === 'question') return answerQuestion(client, reading.text, people, input.author, now);

  const source = sourceFor(reading.mode);
  if (reading.newsletter) {
    const inboxId = await toInbox(client, {
      authorUserId: input.author.userId,
      source,
      body: reading.text,
      reason: 'newsletter',
      detail: 'Looks like a newsletter, not a note.',
    });
    return { status: 'check', reason: 'newsletter', inboxId };
  }

  const known = asKnown(people);
  const candidates = findCandidates(reading, known);
  const today = lagosToday(now);
  const refs = new Set(candidates.map((candidate) => candidate.ref));
  const sort = await callCrmAi(client, {
    actorUserId: input.author.userId,
    messages: buildCrmSortMessages({
      text: reading.text,
      mode: reading.mode,
      candidates,
      authorName: input.author.name,
      today,
      weekday: lagosWeekday(now),
    }),
    schema: CRM_SORT_SCHEMA,
    parse: (raw) => parseCrmSort(raw, refs, today),
    maxOutputTokens: 3000,
  });
  if (!sort) {
    const inboxId = await toInbox(client, {
      authorUserId: input.author.userId,
      source,
      body: reading.text,
      reason: 'ai_down',
      detail: 'The AI could not read it just now. Your note is kept here.',
    });
    return { status: 'check', reason: 'ai_down', inboxId };
  }

  const plan: CrmPlan = buildCrmPlan({ reading, sort, candidates, people: known, authorUserId: input.author.userId, team: input.team });
  if (plan.status === 'check') {
    const inboxId = await toInbox(client, {
      authorUserId: input.author.userId,
      source,
      body: reading.text,
      reason: 'no_name',
      detail: 'No name. It does not know who this is.',
    });
    return { status: 'check', reason: 'no_name', inboxId };
  }
  if (plan.status === 'review') {
    const ids = new Set(plan.items.flatMap((item) => (item.target.type === 'ask' ? item.target.options : item.target.type === 'existing' ? [item.target.personId] : [])));
    const options: Record<string, OptionPerson> = {};
    for (const person of people) if (ids.has(person.id)) options[person.id] = asOption(person);
    return { status: 'review', mode: reading.mode, messageCount: reading.messageCount, items: plan.items, options };
  }
  const save = await savePlanItems(client, {
    items: plan.items,
    author: input.author,
    team: input.team,
    source,
  });
  return { status: 'saved', save };
}

// ── Saving and undo ──────────────────────────────────────────────────────────

type SaveChanges = {
  createdPeople: string[];
  createdCompanies: string[];
  notes: string[];
  followups: string[];
  /** The fields an update overwrote, to put back on Undo. */
  before: Array<{ personId: string; fields: Record<string, unknown> }>;
};

export type SavedSummary = {
  saveId: string;
  headline: string;
  authorUserId: string;
  people: Array<{
    id: string;
    name: string;
    created: boolean;
    company: string | null;
    kind: CrmKind;
    leadType: LeadType | null;
    source: CrmSource | null;
    introducedBy: string | null;
    stage: CrmStage;
    followup: { title: string; dueOn: string; dueTime: string | null; assigneeUserId: string } | null;
  }>;
};

const PERSON_FIELD_COLUMNS: Record<string, string> = {
  role: 'role',
  email: 'email',
  phone: 'phone',
  city: 'city',
  metAt: 'met_at',
};

/**
 * Who introduced someone: a person saved in the same note, else the one person
 * in the CRM with that name, else a new lead with a note saying who they
 * introduced. Never guesses between two people with the same name.
 */
async function findOrAddIntroducer(
  client: SupabaseClient,
  input: { name: string; savedHere: Array<{ id: string; name: string }>; authorUserId: string; saveId: string; introducedName: string; changes: SaveChanges }
): Promise<string | null> {
  const key = normalizeName(input.name);
  if (!key) return null;
  const here = input.savedHere.find((row) => normalizeName(row.name) === key);
  if (here) return here.id;
  const known = peopleNamed(input.name, asKnown(await loadPeople(client)));
  if (known.length === 1) return known[0].id;
  if (known.length > 1) return null;
  const insert = await client
    .from('crm_people')
    .insert({ name: input.name.slice(0, 160), name_key: key, kind: 'lead', stage: 'new', owner_user_id: input.authorUserId, created_by: input.authorUserId, last_note_at: new Date().toISOString() })
    .select('id')
    .single();
  if (insert.error) return null;
  const id = String((insert.data as { id: string }).id);
  input.changes.createdPeople.push(id);
  const note = await client
    .from('crm_notes')
    .insert({ person_id: id, author_user_id: input.authorUserId, source: 'typed', body: `Introduced us to ${input.introducedName}.`, save_id: input.saveId })
    .select('id')
    .single();
  if (note.data) input.changes.notes.push(String((note.data as { id: string }).id));
  return id;
}

export async function savePlanItems(
  client: SupabaseClient,
  input: { items: PlanItem[]; author: CrmTeamMember; team: CrmTeamMember[]; source: 'typed' | 'pasted_chat' | 'pasted_email' }
): Promise<SavedSummary> {
  const { items, author } = input;
  const changes: SaveChanges = { createdPeople: [], createdCompanies: [], notes: [], followups: [], before: [] };
  const nowIso = new Date().toISOString();

  const headlineFor = (summary: SavedSummary['people']): string => {
    if (summary.length > 1) return `Saved ${summary.length} people`;
    const one = summary[0];
    if (!one) return 'Saved';
    if (one.followup && one.followup.assigneeUserId !== author.userId) {
      const mate = input.team.find((member) => member.userId === one.followup?.assigneeUserId);
      return `Handed to ${mate ? mate.name.split(' ')[0] : 'a teammate'}`;
    }
    return one.created ? 'Saved, new person' : `Saved to ${one.name}`;
  };

  const saveInsert = await client
    .from('crm_saves')
    .insert({ author_user_id: author.userId, source: input.source, headline: 'Saving', changes })
    .select('id')
    .single();
  if (saveInsert.error) throw new Error(saveInsert.error.message);
  const saveId = String((saveInsert.data as { id: string }).id);

  const summary: SavedSummary['people'] = [];
  const handoffs: Array<{ userId: string; title: string; personName: string }> = [];
  const introductions: Array<{ personId: string; introducedBy: string; personName: string; alreadySet: boolean }> = [];

  for (const item of items) {
    const companyId = await findOrMakeCompany(client, item.company, author.userId, changes.createdCompanies);
    let personId: string;
    let created = false;
    let finalKind: CrmKind = item.kind;
    let finalStage: CrmStage = item.stage || 'new';
    let finalType: LeadType | null = item.kind === 'lead' ? item.leadType : null;
    let name = item.name;

    if (item.target.type === 'existing') {
      const current = await loadPerson(client, item.target.personId);
      if (!current) continue;
      personId = current.id;
      name = current.name;
      finalKind = current.kind;
      const update: Record<string, unknown> = {};
      const before: Record<string, unknown> = {};
      // Fill what is empty; never overwrite what someone wrote before.
      for (const [field, column] of Object.entries(PERSON_FIELD_COLUMNS)) {
        const value = item[field as keyof PlanItem];
        const existing = current[field as keyof CrmPerson];
        if (value && !existing) {
          update[column] = value;
          before[column] = null;
        }
      }
      finalType = current.leadType;
      if (current.kind === 'lead' && item.leadType && !current.leadType) {
        update.lead_type = item.leadType;
        before.lead_type = null;
        finalType = item.leadType;
      }
      if (companyId && !current.companyId) {
        update.company_id = companyId;
        before.company_id = null;
      }
      if (item.source && !current.source) {
        update.source = item.source;
        before.source = null;
      }
      if (item.amountUsd !== null && current.kind === 'investor' && item.amountUsd !== current.amountUsd) {
        update.amount_usd = item.amountUsd;
        before.amount_usd = current.amountUsd;
      }
      finalStage = current.stage;
      if (item.stage && item.stage !== current.stage && stageFitsKind(current.kind, item.stage)) {
        update.stage = item.stage;
        before.stage = current.stage;
        finalStage = item.stage;
      }
      update.last_note_at = nowIso;
      before.last_note_at = current.lastNoteAt;
      const result = await client.from('crm_people').update(update).eq('id', personId);
      if (result.error) throw new Error(result.error.message);
      changes.before.push({ personId, fields: before });
      if (before.stage !== undefined) {
        const stageNote = await client
          .from('crm_notes')
          .insert({ person_id: personId, author_user_id: author.userId, source: 'stage', body: `Moved to ${CRM_STAGE_LABEL[finalStage]}`, save_id: saveId })
          .select('id')
          .single();
        if (stageNote.data) changes.notes.push(String((stageNote.data as { id: string }).id));
      }
    } else {
      const kind: CrmKind = isCrmKind(item.kind) ? item.kind : 'lead';
      finalKind = kind;
      finalStage = item.stage && stageFitsKind(kind, item.stage) ? item.stage : 'new';
      const insert = await client
        .from('crm_people')
        .insert({
          name: item.name,
          name_key: normalizeName(item.name),
          kind,
          stage: finalStage,
          lead_type: kind === 'lead' ? item.leadType : null,
          source: item.source,
          company_id: companyId,
          role: item.role,
          email: item.email,
          phone: item.phone,
          city: item.city,
          met_at: item.metAt,
          owner_user_id: author.userId,
          amount_usd: kind === 'investor' ? item.amountUsd : null,
          last_note_at: nowIso,
          created_by: author.userId,
        })
        .select('id')
        .single();
      if (insert.error) throw new Error(insert.error.message);
      personId = String((insert.data as { id: string }).id);
      created = true;
      changes.createdPeople.push(personId);
    }

    const note = await client
      .from('crm_notes')
      .insert({ person_id: personId, author_user_id: author.userId, source: input.source, body: item.note, save_id: saveId })
      .select('id')
      .single();
    if (note.error) throw new Error(note.error.message);
    changes.notes.push(String((note.data as { id: string }).id));

    let followup: SavedSummary['people'][number]['followup'] = null;
    if (item.followup && item.followup.include) {
      const fu = await client
        .from('crm_followups')
        .insert({
          person_id: personId,
          title: item.followup.title,
          due_on: item.followup.dueOn,
          due_time: item.followup.dueTime,
          assignee_user_id: item.followup.assigneeUserId,
          created_by: author.userId,
          save_id: saveId,
        })
        .select('id')
        .single();
      if (fu.error) throw new Error(fu.error.message);
      changes.followups.push(String((fu.data as { id: string }).id));
      followup = { title: item.followup.title, dueOn: item.followup.dueOn, dueTime: item.followup.dueTime, assigneeUserId: item.followup.assigneeUserId };
      if (item.followup.assigneeUserId !== author.userId) {
        handoffs.push({ userId: item.followup.assigneeUserId, title: item.followup.title, personName: name });
      }
    }

    if (item.introducedBy) {
      introductions.push({ personId, introducedBy: item.introducedBy, personName: name, alreadySet: item.target.type === 'existing' ? Boolean((await loadPerson(client, personId))?.introducedByPersonId) : false });
    }

    const companyName = companyId ? (await loadCompanies(client, [companyId])).get(companyId) || null : null;
    summary.push({ id: personId, name, created, company: companyName, kind: finalKind, leadType: finalKind === 'lead' ? finalType : null, source: item.source, introducedBy: null, stage: finalStage, followup });
  }

  for (const intro of introductions) {
    if (intro.alreadySet) continue;
    const introducerId = await findOrAddIntroducer(client, {
      name: intro.introducedBy,
      savedHere: summary.filter((row) => row.id !== intro.personId),
      authorUserId: author.userId,
      saveId,
      introducedName: intro.personName,
      changes,
    });
    if (!introducerId || introducerId === intro.personId) continue;
    const linked = await client.from('crm_people').update({ introduced_by_person_id: introducerId }).eq('id', intro.personId).is('introduced_by_person_id', null).select('id, source');
    if (!linked.data?.length) continue;
    const setSource = !(linked.data[0] as { source: string | null }).source;
    if (setSource) await client.from('crm_people').update({ source: 'introduction' }).eq('id', intro.personId);
    const row = summary.find((entry) => entry.id === intro.personId);
    if (row) {
      row.introducedBy = intro.introducedBy;
      row.source = row.source || 'introduction';
    }
    const existingBefore = changes.before.find((entry) => entry.personId === intro.personId);
    const undoFields: Record<string, unknown> = { introduced_by_person_id: null, ...(setSource ? { source: null } : {}) };
    if (existingBefore) Object.assign(existingBefore.fields, undoFields);
    else changes.before.push({ personId: intro.personId, fields: undoFields });
  }

  const headline = headlineFor(summary);
  await client.from('crm_saves').update({ headline, changes }).eq('id', saveId);

  for (const handoff of handoffs) {
    await sendPushToUsers(client, [handoff.userId], {
      title: `${author.name.split(' ')[0]} handed you a follow-up`,
      body: `${handoff.title} (${handoff.personName})`,
      url: '/admin/crm',
      tag: `crm-handoff-${saveId}`,
    });
  }

  return { saveId, headline, authorUserId: author.userId, people: summary };
}

/** Puts a save back the way it was. Only the most recent change to each field is undone. */
export async function undoSave(client: SupabaseClient, saveId: string, userId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data } = await client.from('crm_saves').select('id, changes, undone_at').eq('id', saveId).maybeSingle();
  if (!data) return { ok: false, error: 'That save is gone.' };
  const row = data as { changes: SaveChanges; undone_at: string | null };
  if (row.undone_at) return { ok: false, error: 'Already undone.' };
  const changes = row.changes;

  // Claim it first so two people pressing Undo do it once.
  const claim = await client.from('crm_saves').update({ undone_at: new Date().toISOString(), undone_by: userId }).eq('id', saveId).is('undone_at', null).select('id');
  if (!claim.data?.length) return { ok: false, error: 'Already undone.' };

  if (changes.followups?.length) await client.from('crm_followups').delete().in('id', changes.followups);
  if (changes.notes?.length) await client.from('crm_notes').delete().in('id', changes.notes);
  for (const entry of changes.before || []) {
    if (Object.keys(entry.fields).length) await client.from('crm_people').update(entry.fields).eq('id', entry.personId);
  }
  for (const personId of changes.createdPeople || []) {
    // A person someone has written about since stays.
    const { count } = await client.from('crm_notes').select('id', { count: 'exact', head: true }).eq('person_id', personId);
    if (!count) await client.from('crm_people').delete().eq('id', personId);
  }
  for (const companyId of changes.createdCompanies || []) {
    const { count } = await client.from('crm_people').select('id', { count: 'exact', head: true }).eq('company_id', companyId);
    if (!count) await client.from('crm_companies').delete().eq('id', companyId);
  }
  return { ok: true };
}

// ── Questions and summaries ──────────────────────────────────────────────────

function noteDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });
}

async function notesForAsk(
  client: SupabaseClient,
  personIds: string[] | null,
  people: Map<string, CrmPerson>,
  team: Map<string, string>
): Promise<AskNote[]> {
  let query = client.from('crm_notes').select('id, person_id, author_user_id, source, body, created_at').neq('source', 'stage').order('created_at', { ascending: false }).limit(60);
  if (personIds) {
    if (!personIds.length) return [];
    query = query.in('person_id', personIds);
  }
  const { data } = await query;
  return ((data || []) as Record<string, unknown>[]).map(toNote).map((note, index) => ({
    ref: `n${index + 1}`,
    person: people.get(note.personId)?.name || 'Someone',
    date: noteDate(note.createdAt),
    author: note.authorUserId ? team.get(note.authorUserId) || 'Someone on the team' : 'From the app',
    text: note.body,
  }));
}

async function answerQuestion(client: SupabaseClient, question: string, people: CrmPerson[], author: CrmTeamMember, now: Date): Promise<BoxResult> {
  const known = asKnown(people);
  const candidates = findCandidates({ text: question, emails: [], phones: [] }, known, 6);
  const byId = new Map(people.map((person) => [person.id, person]));
  const team = new Map<string, string>();
  const { data: authors } = await client.from('profiles').select('id, name').limit(200);
  for (const row of (authors || []) as Array<{ id: string; name: string | null }>) team.set(row.id, (row.name || '').split(' ')[0] || 'Someone');

  const ids = candidates.length ? candidates.map((candidate) => candidate.personId) : null;
  const notes = await notesForAsk(client, ids, byId, team);
  const refs = new Set(notes.map((note) => note.ref));
  const answer = await callCrmAi(client, {
    actorUserId: author.userId,
    messages: buildAnswerMessages(question, notes, lagosToday(now)),
    schema: CRM_ANSWER_SCHEMA,
    parse: (raw) => parseAnswer(raw, refs),
    maxOutputTokens: 800,
  });
  const matched = candidates.map((candidate) => byId.get(candidate.personId)).filter((p): p is CrmPerson => Boolean(p)).slice(0, 3);
  return { status: 'answer', answer: answer || fallbackAnswer(notes), people: matched.map(asOption), byAi: Boolean(answer) };
}

/** "Where things stand": written again only when a note came in after the last one. */
export async function ensureSummary(
  client: SupabaseClient,
  input: { subject: string; personIds: string[]; currentSummary: string | null; summaryAt: string | null; lastNoteAt: string | null; actorUserId: string; writeTo: { personId: string } | null }
): Promise<{ summary: string | null; noteCount: number }> {
  const { data, count } = await client
    .from('crm_notes')
    .select('id, person_id, author_user_id, source, body, created_at', { count: 'exact' })
    .in('person_id', input.personIds.length ? input.personIds : ['00000000-0000-0000-0000-000000000000'])
    .not('source', 'in', '(stage,draft)')
    .order('created_at', { ascending: false })
    .limit(40);
  const noteCount = count || 0;
  const fresh = input.summaryAt && input.lastNoteAt && input.summaryAt >= input.lastNoteAt;
  if (fresh || noteCount < 2) return { summary: noteCount < 2 ? null : input.currentSummary, noteCount };

  const notes: AskNote[] = ((data || []) as Record<string, unknown>[]).map(toNote).map((note, index) => ({
    ref: `n${index + 1}`,
    person: input.subject,
    date: noteDate(note.createdAt),
    author: 'team',
    text: note.body,
  }));
  const summary = await callCrmAi(client, {
    actorUserId: input.actorUserId,
    messages: buildSummaryMessages(input.subject, notes),
    schema: CRM_SUMMARY_SCHEMA,
    parse: parseSummary,
    maxOutputTokens: 400,
  });
  if (summary && input.writeTo) {
    await client.from('crm_people').update({ summary, summary_at: new Date().toISOString() }).eq('id', input.writeTo.personId);
  }
  return { summary: summary || input.currentSummary, noteCount };
}

// ── Notes, stages, follow-ups ────────────────────────────────────────────────

export async function addNote(
  client: SupabaseClient,
  input: { personId: string; authorUserId: string | null; body: string; source?: 'typed' | 'app' | 'import' | 'stage' }
): Promise<void> {
  const body = input.body.trim().slice(0, 20000);
  if (!body) return;
  await client.from('crm_notes').insert({ person_id: input.personId, author_user_id: input.authorUserId, source: input.source || 'typed', body });
  if (input.source !== 'stage' && input.source !== 'app') {
    await client.from('crm_people').update({ last_note_at: new Date().toISOString() }).eq('id', input.personId);
  }
}

export async function moveStage(
  client: SupabaseClient,
  input: { personId: string; stage: CrmStage; reason: string | null; note: string | null; userId: string }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const person = await loadPerson(client, input.personId);
  if (!person) return { ok: false, error: 'That person is gone.' };
  if (!stageFitsKind(person.kind, input.stage)) return { ok: false, error: 'That stage is not for this kind of person.' };
  if (person.stage === input.stage) return { ok: true };
  const closing = input.stage === 'lost' || input.stage === 'passed';
  const result = await client
    .from('crm_people')
    .update({ stage: input.stage, closed_reason: closing ? input.reason : null, closed_note: closing ? input.note : null })
    .eq('id', person.id)
    .eq('stage', person.stage)
    .select('id');
  if (!result.data?.length) return { ok: false, error: 'Someone moved them a moment ago. Refresh to see.' };
  const why = closing && input.reason ? `. Why: ${input.reason}${input.note ? `. ${input.note}` : ''}` : '';
  await addNote(client, { personId: person.id, authorUserId: input.userId, body: `Moved to ${CRM_STAGE_LABEL[input.stage]}${why}`, source: 'stage' });
  return { ok: true };
}

export type PersonPatch = Partial<{
  name: string;
  kind: CrmKind;
  leadType: LeadType | null;
  company: string | null;
  role: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  metAt: string | null;
  ownerUserId: string | null;
  amountUsd: number | null;
  source: CrmSource | null;
  introducedByPersonId: string | null;
}>;

export async function updatePerson(client: SupabaseClient, personId: string, patch: PersonPatch, userId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const person = await loadPerson(client, personId);
  if (!person) return { ok: false, error: 'That person is gone.' };
  const update: Record<string, unknown> = {};
  if (patch.name !== undefined && patch.name.trim()) {
    update.name = patch.name.trim().slice(0, 160);
    update.name_key = normalizeName(String(update.name));
  }
  if (patch.kind !== undefined && isCrmKind(patch.kind) && patch.kind !== person.kind) {
    update.kind = patch.kind;
    update.stage = stageForKindChange(patch.kind, person.stage);
    if (patch.kind !== 'investor') update.amount_usd = null;
    if (patch.kind !== 'lead') update.lead_type = null;
  }
  const kindAfter = (update.kind as CrmKind | undefined) || person.kind;
  if (patch.leadType !== undefined && kindAfter === 'lead' && (patch.leadType === null || isLeadType(patch.leadType))) update.lead_type = patch.leadType;
  if (patch.company !== undefined) update.company_id = await findOrMakeCompany(client, patch.company, userId, []);
  if (patch.source !== undefined && (patch.source === null || isCrmSource(patch.source))) {
    update.source = patch.source;
    if (patch.source !== person.source) update.source_detail = null;
  }
  if (patch.introducedByPersonId !== undefined) {
    if (patch.introducedByPersonId === personId) return { ok: false, error: 'Someone cannot introduce themselves.' };
    if (patch.introducedByPersonId && !(await loadPerson(client, patch.introducedByPersonId))) return { ok: false, error: 'That person is gone.' };
    update.introduced_by_person_id = patch.introducedByPersonId;
  }
  for (const [field, column] of Object.entries({ ...PERSON_FIELD_COLUMNS, ownerUserId: 'owner_user_id', amountUsd: 'amount_usd' })) {
    const value = patch[field as keyof PersonPatch];
    if (value !== undefined) update[column] = value;
  }
  if (!Object.keys(update).length) return { ok: true };
  const result = await client.from('crm_people').update(update).eq('id', personId);
  return result.error ? { ok: false, error: 'Could not save that.' } : { ok: true };
}

/** Deletes a person and every note about them, for good (cascade). */
export async function removePerson(client: SupabaseClient, personId: string): Promise<boolean> {
  const result = await client.from('crm_people').delete().eq('id', personId).select('id');
  return Boolean(result.data?.length);
}

export async function updateFollowup(
  client: SupabaseClient,
  input: { id: string; userId: string; done?: boolean; dueOn?: string; dueTime?: string | null; assigneeUserId?: string }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const update: Record<string, unknown> = {};
  if (input.done === true) {
    update.done_at = new Date().toISOString();
    update.done_by = input.userId;
  } else if (input.done === false) {
    update.done_at = null;
    update.done_by = null;
  }
  if (input.dueOn) update.due_on = input.dueOn;
  if (input.dueTime !== undefined) update.due_time = input.dueTime;
  if (input.assigneeUserId) update.assignee_user_id = input.assigneeUserId;
  const result = await client.from('crm_followups').update(update).eq('id', input.id).select('id, person_id, title');
  if (result.error || !result.data?.length) return { ok: false, error: 'Could not change that follow-up.' };
  const row = result.data[0] as { person_id: string; title: string };
  if (input.done === true) {
    await addNote(client, { personId: row.person_id, authorUserId: input.userId, body: `Done: ${row.title}`, source: 'stage' });
  }
  if (input.assigneeUserId && input.assigneeUserId !== input.userId) {
    await sendPushToUsers(client, [input.assigneeUserId], {
      title: 'A follow-up is yours now',
      body: row.title,
      url: '/admin/crm',
      tag: `crm-followup-${input.id}`,
    });
  }
  return { ok: true };
}

export async function addFollowup(
  client: SupabaseClient,
  input: { personId: string; title: string; dueOn: string; dueTime: string | null; assigneeUserId: string; userId: string }
): Promise<boolean> {
  const result = await client.from('crm_followups').insert({
    person_id: input.personId,
    title: input.title,
    due_on: input.dueOn,
    due_time: input.dueTime,
    assignee_user_id: input.assigneeUserId,
    created_by: input.userId,
  });
  if (result.error) return false;
  if (input.assigneeUserId !== input.userId) {
    await sendPushToUsers(client, [input.assigneeUserId], { title: 'A follow-up is yours now', body: input.title, url: '/admin/crm' });
  }
  return true;
}

// ── Merging ──────────────────────────────────────────────────────────────────

export async function mergePeople(client: SupabaseClient, keepId: string, dropId: string, userId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (keepId === dropId) return { ok: false, error: 'Pick two different people.' };
  const [keep, drop] = await Promise.all([loadPerson(client, keepId), loadPerson(client, dropId)]);
  if (!keep || !drop) return { ok: false, error: 'One of them is gone.' };
  await client.from('crm_notes').update({ person_id: keep.id }).eq('person_id', drop.id);
  await client.from('crm_followups').update({ person_id: keep.id }).eq('person_id', drop.id);
  const fill: Record<string, unknown> = {};
  if (!keep.email && drop.email) fill.email = drop.email;
  if (!keep.phone && drop.phone) fill.phone = drop.phone;
  if (!keep.companyId && drop.companyId) fill.company_id = drop.companyId;
  if (!keep.role && drop.role) fill.role = drop.role;
  if (!keep.city && drop.city) fill.city = drop.city;
  if (!keep.metAt && drop.metAt) fill.met_at = drop.metAt;
  if (!keep.linkedWorkspaceId && drop.linkedWorkspaceId) {
    fill.linked_workspace_id = drop.linkedWorkspaceId;
    fill.linked_team_name = drop.linkedTeamName;
    fill.linked_team_state = drop.linkedTeamState;
  }
  const last = [keep.lastNoteAt, drop.lastNoteAt].filter(Boolean).sort().pop();
  if (last) fill.last_note_at = last;
  fill.summary_at = null;
  await client.from('crm_people').update(fill).eq('id', keep.id);
  await client.from('crm_people').delete().eq('id', drop.id);
  await addNote(client, { personId: keep.id, authorUserId: userId, body: `Merged with ${drop.name}`, source: 'stage' });
  return { ok: true };
}

export async function dismissPair(client: SupabaseClient, x: string, y: string, userId: string): Promise<void> {
  const [a, b] = x < y ? [x, y] : [y, x];
  await client.from('crm_merge_dismissals').upsert({ person_a: a, person_b: b, created_by: userId });
}

export async function loadDismissedPairs(client: SupabaseClient): Promise<Set<string>> {
  const { data } = await client.from('crm_merge_dismissals').select('person_a, person_b').limit(5000);
  return new Set(((data || []) as Array<{ person_a: string; person_b: string }>).map((row) => `${row.person_a}:${row.person_b}`));
}

// ── Linked teams ─────────────────────────────────────────────────────────────

const LINK_RECHECK_MS = 6 * 60 * 60 * 1000;
const LINK_BATCH = 25;

/**
 * For leads whose email has an account: link their team, and move them to
 * Trial or Paying by themselves. Run lazily when the CRM opens, a few at a
 * time, each person at most every six hours. Never throws.
 */
export async function syncLinkedTeams(client: SupabaseClient, people: CrmPerson[], internalEmails: Set<string>): Promise<number> {
  try {
    const now = Date.now();
    const due = people
      .filter((person) => person.email && !internalEmails.has(person.email))
      .filter((person) => !person.linkedCheckedAt || now - Date.parse(person.linkedCheckedAt) > LINK_RECHECK_MS)
      .slice(0, LINK_BATCH);
    if (!due.length) return 0;

    const emails = due.map((person) => person.email as string);
    const { data } = await client.from('profiles').select('id, email').in('email', emails);
    const byEmail = new Map(((data || []) as Array<{ id: string; email: string }>).map((row) => [row.email.toLowerCase(), row.id]));
    let moved = 0;
    for (const person of due) {
      const userId = byEmail.get(person.email as string);
      const update: Record<string, unknown> = { linked_checked_at: new Date().toISOString() };
      if (userId) {
        const access = await getTeamAccessForUser(userId);
        update.linked_workspace_id = access.primaryWorkspaceId;
        update.linked_team_name = access.teamName;
        update.linked_team_state = access.state;
        if (!person.linkedWorkspaceId && access.primaryWorkspaceId) {
          await addNote(client, {
            personId: person.id,
            authorUserId: null,
            body: `Signed up${access.teamName ? ` as team ${access.teamName}` : ''}. Linked by email.`,
            source: 'app',
          });
        }
        const target = autoStageFor(person.kind, person.stage, access.state);
        if (target) {
          update.stage = target;
          moved += 1;
          await addNote(client, {
            personId: person.id,
            authorUserId: null,
            body: target === 'paying' ? 'Their team started paying. Moved to Paying.' : 'Their team started a trial. Moved to Trial.',
            source: 'app',
          });
        }
      }
      await client.from('crm_people').update(update).eq('id', person.id);
    }
    return moved;
  } catch (error) {
    console.error('[crm] syncLinkedTeams failed', error);
    return 0;
  }
}

// ── App users ────────────────────────────────────────────────────────────────

export const APP_SYNC_SETTINGS_KEY = 'crm_app_sync';
const APP_TEAM_LIMIT = 3000;
const NEW_SIGNUP_BATCH = 100;
const shortDay = (iso: string): string =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' }).format(new Date(iso));

/** Every team (or those made after `since`) with its owner and plan state, the way Admin, Teams works it out. */
export async function loadAppTeams(client: SupabaseClient, since?: string): Promise<AppTeam[]> {
  let query = client
    .from('workspaces')
    .select('id, owner_id, name, created_at, trial_started_at, trial_ends_at, comped_at, billing_plan, billing_locked_amount')
    .order('created_at', { ascending: true })
    .limit(since ? NEW_SIGNUP_BATCH : APP_TEAM_LIMIT);
  if (since) query = query.gt('created_at', since);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const workspaces = (data || []) as Array<{
    id: string; owner_id: string | null; name: string | null; created_at: string | null;
    trial_started_at: string | null; trial_ends_at: string | null; comped_at: string | null;
    billing_plan: string | null; billing_locked_amount: number | null;
  }>;
  const ownerIds = Array.from(new Set(workspaces.map((row) => row.owner_id).filter((id): id is string => Boolean(id))));
  if (!ownerIds.length) return [];
  const [profiles, subscriptions, signupLinks] = await Promise.all([
    client.from('profiles').select('id, name, artist_name, email, role, is_subscribed, paid_at').in('id', ownerIds),
    client.from('subscriptions').select('user_id, plan, status, expires_at').in('user_id', ownerIds),
    client.from('source_link_events').select('user_id, slug').eq('kind', 'signup').in('user_id', ownerIds),
  ]);
  const slugByUser = new Map(((signupLinks.data || []) as Array<{ user_id: string; slug: string }>).map((row) => [row.user_id, row.slug]));
  type ProfileRow = { id: string; name: string | null; artist_name: string | null; email: string | null; role: string | null; is_subscribed: boolean | null; paid_at: string | null };
  type SubRow = { user_id: string; plan: string | null; status: string | null; expires_at: string | null };
  const profileById = new Map(((profiles.data || []) as ProfileRow[]).map((row) => [row.id, row]));
  const subByUser = new Map(((subscriptions.data || []) as SubRow[]).map((row) => [row.user_id, row]));
  const now = new Date();
  const teams: AppTeam[] = [];
  for (const row of workspaces) {
    if (!row.owner_id) continue;
    const profile = profileById.get(row.owner_id);
    const subscription = subByUser.get(row.owner_id);
    const { resolution } = resolveAdminTeamAccess({ workspace: row, profile, subscription, now });
    teams.push({
      workspaceId: row.id,
      teamName: row.name,
      createdAt: row.created_at,
      ownerUserId: row.owner_id,
      ownerName: profile?.name || profile?.artist_name || null,
      ownerEmail: profile?.email || null,
      ownerRole: profile?.role || null,
      plan: subscription?.plan || null,
      state: resolution.state,
      reason: resolution.reason,
      sourceSlug: slugByUser.get(row.owner_id) || null,
    });
  }
  return teams;
}

async function existingByEmail(client: SupabaseClient, emails: string[]): Promise<Array<{ id: string; email: string | null; linkedWorkspaceId: string | null; leadType: LeadType | null; kind: CrmKind }>> {
  const out: Array<{ id: string; email: string | null; linkedWorkspaceId: string | null; leadType: LeadType | null; kind: CrmKind }> = [];
  for (let i = 0; i < emails.length; i += 200) {
    const { data } = await client.from('crm_people').select('id, email, linked_workspace_id, lead_type, kind').in('email', emails.slice(i, i + 200));
    for (const row of (data || []) as Array<{ id: string; email: string | null; linked_workspace_id: string | null; lead_type: string | null; kind: CrmKind }>) {
      out.push({ id: row.id, email: row.email, linkedWorkspaceId: row.linked_workspace_id, leadType: isLeadType(row.lead_type) ? row.lead_type : null, kind: row.kind });
    }
  }
  return out;
}

export type AppUserPreview = { add: number; link: number; paying: number; trial: number; stopped: number; neverPaid: number };

/**
 * Adds app users as leads and links the ones already here. With `commit` false
 * it only counts. A commit is one save, so one Undo takes it back. Our own
 * accounts are left out. Nothing is sent to anyone.
 */
export async function bringInAppUsers(
  client: SupabaseClient,
  internalEmails: { has(email: string): boolean },
  author: CrmTeamMember | null
): Promise<{ preview: AppUserPreview; saveId: string | null }> {
  const startedAt = new Date().toISOString();
  const teams = await loadAppTeams(client);
  const result = await applyAppTeams(client, teams, internalEmails, author ? { authorUserId: author.userId, withSave: true } : null);
  // Everyone up to now is handled; new sign-ups from here are added by syncNewSignups.
  if (author) await startAppSync(client, startedAt);
  return result;
}

async function applyAppTeams(
  client: SupabaseClient,
  teams: AppTeam[],
  internalEmails: { has(email: string): boolean },
  write: { authorUserId: string | null; withSave: boolean } | null
): Promise<{ preview: AppUserPreview; saveId: string | null }> {
  const emails = Array.from(new Set(teams.map((team) => String(team.ownerEmail || '').trim().toLowerCase()).filter((email) => email.includes('@'))));
  const existing = await existingByEmail(client, emails);
  const existingById = new Map(existing.map((row) => [row.id, row]));
  const plan = planAppUsers(teams, existing, internalEmails);
  // A person already linked to this team needs nothing.
  const link = plan.link.filter((entry) => existingById.get(entry.personId)?.linkedWorkspaceId !== entry.team.workspaceId);
  const preview: AppUserPreview = {
    add: plan.add.length,
    link: link.length,
    paying: plan.counts.paying,
    trial: plan.counts.trial,
    stopped: plan.counts.stopped,
    neverPaid: plan.counts.never_paid,
  };
  if (!write || (!plan.add.length && !link.length)) return { preview, saveId: null };

  const changes: SaveChanges = { createdPeople: [], createdCompanies: [], notes: [], followups: [], before: [] };
  let saveId: string | null = null;
  if (write.withSave && write.authorUserId) {
    const save = await client
      .from('crm_saves')
      .insert({ author_user_id: write.authorUserId, source: 'app', headline: 'Adding app users', changes })
      .select('id')
      .single();
    if (save.error) throw new Error(save.error.message);
    saveId = String((save.data as { id: string }).id);
  }
  const nowIso = new Date().toISOString();

  for (let i = 0; i < plan.add.length; i += 200) {
    const chunk = plan.add.slice(i, i + 200);
    const inserted = await client
      .from('crm_people')
      .insert(
        chunk.map((row) => ({
          name: row.name,
          name_key: normalizeName(row.name),
          kind: 'lead',
          stage: row.stage,
          lead_type: row.leadType,
          source: 'app_signup',
          source_detail: appSourceDetail(row.sourceSlug),
          closed_reason: row.closedReason,
          email: row.email,
          owner_user_id: null,
          last_note_at: nowIso,
          created_by: write.authorUserId,
          linked_workspace_id: row.workspaceId,
          linked_team_name: row.teamName,
          linked_team_state: row.state,
          linked_checked_at: nowIso,
        }))
      )
      .select('id, email');
    if (inserted.error) throw new Error(inserted.error.message);
    const idByEmail = new Map(((inserted.data || []) as Array<{ id: string; email: string }>).map((row) => [row.email, row.id]));
    const notes = chunk
      .map((row) => ({ personId: idByEmail.get(row.email), body: joinedNote(row, shortDay) }))
      .filter((row): row is { personId: string; body: string } => Boolean(row.personId));
    changes.createdPeople.push(...notes.map((row) => row.personId));
    const noteInsert = await client
      .from('crm_notes')
      .insert(notes.map((row) => ({ person_id: row.personId, author_user_id: null, source: 'app', body: row.body, save_id: saveId })))
      .select('id');
    if (noteInsert.error) throw new Error(noteInsert.error.message);
    changes.notes.push(...((noteInsert.data || []) as Array<{ id: string }>).map((row) => String(row.id)));
  }

  for (const entry of link) {
    const current = existingById.get(entry.personId);
    if (!current) continue;
    const update: Record<string, unknown> = {
      linked_workspace_id: entry.team.workspaceId,
      linked_team_name: entry.team.teamName,
      linked_team_state: entry.team.state,
      linked_checked_at: nowIso,
    };
    const before: Record<string, unknown> = { linked_workspace_id: current.linkedWorkspaceId, linked_team_name: null, linked_team_state: null, linked_checked_at: null };
    await client.from('crm_people').update(update).eq('id', entry.personId);
    changes.before.push({ personId: entry.personId, fields: before });
    const note = await client
      .from('crm_notes')
      .insert({ person_id: entry.personId, author_user_id: null, source: 'app', body: `${joinedNote(entry.team, shortDay)} Linked by email.`, save_id: saveId })
      .select('id')
      .single();
    if (note.data) changes.notes.push(String((note.data as { id: string }).id));
  }

  if (saveId) {
    const parts = [plan.add.length ? `Added ${plan.add.length} app user${plan.add.length === 1 ? '' : 's'}` : '', link.length ? `linked ${link.length}` : ''].filter(Boolean);
    const headline = parts.join(', ').replace(/^linked/, 'Linked');
    await client.from('crm_saves').update({ headline, changes }).eq('id', saveId);
  }
  return { preview, saveId };
}

function appSourceDetail(slug: string | null | undefined): string | null {
  const link = resolveSourceLink(slug);
  return link ? `${link.label} link`.slice(0, 120) : null;
}

/** Marks "from now on" for new sign-ups, so they are not added twice by the button and the sync. */
export async function startAppSync(client: SupabaseClient, since: string): Promise<void> {
  await client.from('app_settings').upsert({ key: APP_SYNC_SETTINGS_KEY, value_json: { since } }, { onConflict: 'key' });
}

/**
 * New sign-ups become New leads by themselves (#1485, decision 3). Lazy: run
 * when the CRM opens. The first run only marks the start, so the bring-in
 * button handles everyone from before. The cursor is claimed before writing,
 * so two people opening the CRM at once add each person once. Never throws.
 */
export async function syncNewSignups(client: SupabaseClient, internalEmails: { has(email: string): boolean }): Promise<number> {
  try {
    const { data } = await client.from('app_settings').select('value_json').eq('key', APP_SYNC_SETTINGS_KEY).maybeSingle();
    const since = (data as { value_json?: { since?: unknown } } | null)?.value_json?.since;
    if (typeof since !== 'string' || !Number.isFinite(Date.parse(since))) {
      await startAppSync(client, new Date().toISOString());
      return 0;
    }
    const teams = await loadAppTeams(client, since);
    if (!teams.length) return 0;
    const newest = teams.reduce((max, team) => (team.createdAt && team.createdAt > max ? team.createdAt : max), since);
    const claim = await client
      .from('app_settings')
      .update({ value_json: { since: newest } })
      .eq('key', APP_SYNC_SETTINGS_KEY)
      .eq('value_json->>since', since)
      .select('key');
    if (!claim.data?.length) return 0;
    const { preview } = await applyAppTeams(client, teams, internalEmails, { authorUserId: null, withSave: false });
    return preview.add + preview.link;
  } catch (error) {
    console.error('[crm] syncNewSignups failed', error);
    return 0;
  }
}

// ── The waitlist and the feedback form ───────────────────────────────────────

export const WAITLIST_SYNC_SETTINGS_KEY = 'crm_waitlist_sync';
export const FEEDBACK_SYNC_SETTINGS_KEY = 'crm_feedback_sync';
const INFLOW_BATCH = 100;
/** Each inflow stops after this long, so the CRM still opens inside its 30 seconds; the rest comes next open. */
const INFLOW_BUDGET_MS = 8_000;

/** A tagged-template SQL function for the marketing site's Neon database (the waitlist lives there). */
export type NeonSql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;

async function readCursor(client: SupabaseClient, key: string): Promise<Record<string, unknown> | null> {
  const { data } = await client.from('app_settings').select('value_json').eq('key', key).maybeSingle();
  const value = (data as { value_json?: unknown } | null)?.value_json;
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

/** Moves a cursor from `from` to `to`, only if nobody moved it first. False means someone else is on it. */
async function claimCursor(client: SupabaseClient, key: string, field: string, from: string | null, to: string): Promise<boolean> {
  if (from === null) {
    const inserted = await client.from('app_settings').insert({ key, value_json: { [field]: to } }).select('key');
    return Boolean(inserted.data?.length);
  }
  const claim = await client
    .from('app_settings')
    .update({ value_json: { [field]: to } })
    .eq('key', key)
    .eq(`value_json->>${field}`, from)
    .select('key');
  return Boolean(claim.data?.length);
}

type PersonByContact = { id: string; email: string | null; phone: string | null; source: string | null; kind: CrmKind };

async function peopleByContact(client: SupabaseClient, emails: string[], phones: string[]): Promise<PersonByContact[]> {
  const out: PersonByContact[] = [];
  const columns = 'id, email, phone, source, kind';
  if (emails.length) {
    const { data } = await client.from('crm_people').select(columns).in('email', emails);
    out.push(...((data || []) as PersonByContact[]));
  }
  if (phones.length) {
    const { data } = await client.from('crm_people').select(columns).in('phone', phones);
    out.push(...((data || []) as PersonByContact[]));
  }
  return out;
}

/**
 * Waitlist people become New leads by themselves (#1485, decision 2), oldest
 * first, 100 each time the CRM opens. Someone already here gets a note and,
 * if they have none, the Waitlist source. Our own accounts are left out.
 * Never throws.
 */
export async function syncWaitlist(client: SupabaseClient, sql: NeonSql | null, internalEmails: { has(email: string): boolean }): Promise<number> {
  if (!sql) return 0;
  try {
    const cursor = await readCursor(client, WAITLIST_SYNC_SETTINGS_KEY);
    const lastId = typeof cursor?.lastId === 'string' && /^\d+$/.test(cursor.lastId) ? cursor.lastId : null;
    const rows = (await sql`
      SELECT id, email, name, phone, role, metadata, "createdAt"
      FROM "User"
      WHERE id > ${Number(lastId || 0)}
      ORDER BY id ASC
      LIMIT ${INFLOW_BATCH}
    `) as Array<{ id: number; email: string; name: string | null; phone: string | null; role: string | null; metadata: Record<string, unknown> | null; createdAt: string | Date }>;
    if (!rows.length) return 0;

    const entries: WaitlistEntry[] = rows
      .map((row) => ({
        id: row.id,
        email: String(row.email || '').trim().toLowerCase(),
        name: row.name,
        phone: normalizePhone(row.phone),
        role: row.role,
        source: typeof row.metadata?.source === 'string' ? row.metadata.source : null,
        createdAt: new Date(row.createdAt).toISOString(),
      }));
    const existing = await peopleByContact(client, Array.from(new Set(entries.map((entry) => entry.email))), []);
    const byEmail = new Map(existing.map((row) => [String(row.email).toLowerCase(), row]));
    const seen = new Set<string>();
    const startedAt = Date.now();
    let cursorAt = lastId;
    let added = 0;
    // One row at a time: the cursor moves past a row just before that row is
    // filed, and only if nobody moved it first. A timeout can lose at most the
    // one row in hand (it stops early, after INFLOW_BUDGET_MS, to avoid that),
    // and two open tabs never file the same person twice.
    for (const entry of entries) {
      if (Date.now() - startedAt > INFLOW_BUDGET_MS) break;
      const rowId = String(entry.id);
      if (!(await claimCursor(client, WAITLIST_SYNC_SETTINGS_KEY, 'lastId', cursorAt, rowId))) break;
      cursorAt = rowId;
      if (!entry.email.includes('@') || internalEmails.has(entry.email)) continue;
      if (seen.has(entry.email)) continue;
      seen.add(entry.email);
      const body = waitlistNote(entry, shortDay);
      const here = byEmail.get(entry.email);
      if (here) {
        await client.from('crm_notes').insert({ person_id: here.id, author_user_id: null, source: 'waitlist', body });
        if (!here.source) await client.from('crm_people').update({ source: 'waitlist' }).eq('id', here.id);
        continue;
      }
      const name = waitlistName(entry);
      const inserted = await client
        .from('crm_people')
        .insert({
          name,
          name_key: normalizeName(name),
          kind: 'lead',
          stage: 'new',
          lead_type: waitlistLeadType(entry.role),
          source: 'waitlist',
          source_detail: entry.source ? entry.source.slice(0, 120) : null,
          email: entry.email,
          phone: entry.phone,
          owner_user_id: null,
          last_note_at: entry.createdAt,
          created_at: entry.createdAt,
        })
        .select('id')
        .single();
      if (inserted.error) continue;
      await client.from('crm_notes').insert({ person_id: String((inserted.data as { id: string }).id), author_user_id: null, source: 'waitlist', body, created_at: entry.createdAt });
      added += 1;
    }
    return added;
  } catch (error) {
    console.error('[crm] syncWaitlist failed', error);
    return 0;
  }
}

/**
 * Feedback answers become notes (#1485, decision 2): on the person already
 * here by email or phone, else on a New lead. "Happy to get on a call" adds a
 * follow-up for the founder, due the day it came in. Answers with no way to
 * reach the sender are left out. Never throws.
 */
export async function syncFeedback(client: SupabaseClient, founderUserId: string | null, internalEmails: { has(email: string): boolean }): Promise<number> {
  try {
    const cursor = await readCursor(client, FEEDBACK_SYNC_SETTINGS_KEY);
    const since = typeof cursor?.since === 'string' && Number.isFinite(Date.parse(cursor.since)) ? cursor.since : null;
    let query = client
      .from('product_feedback_answers')
      .select('id, user_id, feel, main_use, best_for, better, help, contact, name, created_at')
      .order('created_at', { ascending: true })
      .limit(INFLOW_BATCH);
    if (since) query = query.gt('created_at', since);
    const { data, error } = await query;
    if (error || !data?.length) return 0;
    type Row = { id: string; user_id: string | null; feel: FeedbackEntry['feel']; main_use: string; best_for: string; better: string; help: FeedbackEntry['help']; contact: string; name: string; created_at: string };
    const rows = data as Row[];

    const userIds = Array.from(new Set(rows.map((row) => row.user_id).filter((id): id is string => Boolean(id))));
    const accounts = userIds.length ? await client.from('profiles').select('id, email').in('id', userIds) : { data: [] };
    const emailByUser = new Map(((accounts.data || []) as Array<{ id: string; email: string | null }>).map((row) => [row.id, row.email]));
    let filed = 0;
    const startedAt = Date.now();
    const now = new Date();
    let cursorAt = since;
    // One row at a time, as the waitlist does: the cursor moves just before
    // each answer is filed, so a timeout loses at most the one in hand.
    for (const row of rows) {
      if (Date.now() - startedAt > INFLOW_BUDGET_MS) break;
      if (!(await claimCursor(client, FEEDBACK_SYNC_SETTINGS_KEY, 'since', cursorAt, row.created_at))) break;
      cursorAt = row.created_at;
      const entry: FeedbackEntry = {
        id: row.id,
        userId: row.user_id,
        accountEmail: row.user_id ? emailByUser.get(row.user_id) || null : null,
        feel: row.feel,
        mainUse: row.main_use,
        bestFor: row.best_for,
        better: row.better,
        help: row.help || [],
        contact: row.contact,
        name: row.name,
        createdAt: row.created_at,
      };
      const who = feedbackIdentity(entry);
      if (!who || (who.email && internalEmails.has(who.email))) continue;
      const [here] = await peopleByContact(client, who.email ? [who.email] : [], who.phone ? [who.phone] : []);
      let personId = here?.id || null;
      if (here && !here.source) await client.from('crm_people').update({ source: 'feedback_form' }).eq('id', here.id);
      if (!personId) {
        const inserted = await client
          .from('crm_people')
          .insert({ name: who.name, name_key: normalizeName(who.name), kind: 'lead', stage: 'new', source: 'feedback_form', email: who.email, phone: who.phone, owner_user_id: null, created_at: entry.createdAt })
          .select('id')
          .single();
        if (inserted.error) continue;
        personId = String((inserted.data as { id: string }).id);
      }
      await client.from('crm_notes').insert({ person_id: personId, author_user_id: null, source: 'feedback', body: feedbackNote(entry), created_at: entry.createdAt });
      await client.from('crm_people').update({ last_note_at: entry.createdAt }).eq('id', personId).or(`last_note_at.is.null,last_note_at.lt.${new Date(entry.createdAt).toISOString()}`);
      if (wantsCallFollowup(entry, now) && founderUserId) {
        await client.from('crm_followups').insert({
          person_id: personId,
          title: `Call ${who.name.split(' ')[0]}: asked for a call on the feedback form`.slice(0, 300),
          due_on: lagosToday(now),
          assignee_user_id: founderUserId,
          created_by: null,
        });
      }
      filed += 1;
    }
    return filed;
  } catch (error) {
    console.error('[crm] syncFeedback failed', error);
    return 0;
  }
}

// ── This week, and paying teams ──────────────────────────────────────────────

const MOVES_LIMIT = 20000;
/** How far back moves are read for the funnel's stays and the biggest drop (both look back 60 days or less). */
const MOVES_LOOKBACK_DAYS = 180;

/**
 * Moves from `since` on, newest kept if there are more than the limit, in
 * time order. Every move records where it came from, so a week's numbers do
 * not need anything older than the week itself.
 */
async function loadMoves(client: SupabaseClient, since: string): Promise<WeekMove[]> {
  const { data } = await client
    .from('crm_stage_moves')
    .select('person_id, from_stage, to_stage, moved_at')
    .gte('moved_at', since)
    .order('moved_at', { ascending: false })
    .limit(MOVES_LIMIT);
  return ((data || []) as Array<{ person_id: string; from_stage: CrmStage | null; to_stage: CrmStage; moved_at: string }>).reverse().map((row) => ({
    personId: row.person_id,
    fromStage: row.from_stage,
    toStage: row.to_stage,
    movedAt: new Date(row.moved_at).toISOString(),
  }));
}

export type TeamHealthRow = {
  personId: string;
  name: string;
  ownerUserId: string | null;
  teamName: string | null;
  plan: string | null;
  planLabel: string | null;
  monthlyNaira: number | null;
  lastActiveAt: string | null;
  releasesThisMonth: number;
  renewsAt: string | null;
  health: TeamHealth;
};

/** Health for each person whose linked team pays (#1485, decision 5). Read from the app, never written. */
export async function loadTeamHealth(client: SupabaseClient, people: CrmPerson[], now: Date = new Date()): Promise<TeamHealthRow[]> {
  const paying = people.filter((person) => person.kind === 'lead' && person.stage === 'paying' && person.linkedWorkspaceId);
  const workspaceIds = Array.from(new Set(paying.map((person) => person.linkedWorkspaceId as string)));
  if (!workspaceIds.length) return [];
  const [workspaces, members, artists] = await Promise.all([
    client.from('workspaces').select('id, owner_id, name').in('id', workspaceIds),
    client.from('workspace_members').select('workspace_id, user_id, status').in('workspace_id', workspaceIds),
    client.from('artists').select('id, workspace_id').in('workspace_id', workspaceIds),
  ]);
  const ownerByWorkspace = new Map(((workspaces.data || []) as Array<{ id: string; owner_id: string | null }>).map((row) => [row.id, row.owner_id]));
  const usersByWorkspace = new Map<string, Set<string>>();
  const addUser = (workspaceId: string, userId: string | null) => {
    if (!userId) return;
    const set = usersByWorkspace.get(workspaceId) || new Set<string>();
    set.add(userId);
    usersByWorkspace.set(workspaceId, set);
  };
  for (const [workspaceId, ownerId] of ownerByWorkspace) addUser(workspaceId, ownerId);
  for (const row of (members.data || []) as Array<{ workspace_id: string; user_id: string | null; status: string | null }>) {
    if (row.status && row.status !== 'active') continue;
    addUser(row.workspace_id, row.user_id);
  }
  const allUsers = Array.from(new Set(Array.from(usersByWorkspace.values()).flatMap((set) => Array.from(set))));
  const ownerIds = Array.from(new Set(Array.from(ownerByWorkspace.values()).filter((id): id is string => Boolean(id))));
  const artistRows = (artists.data || []) as Array<{ id: string; workspace_id: string }>;
  const workspaceByArtist = new Map(artistRows.map((row) => [row.id, row.workspace_id]));

  const today = lagosToday(now);
  const monthStart = `${today.slice(0, 7)}-01`;
  const next = new Date(`${monthStart}T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const monthEnd = next.toISOString().slice(0, 10);

  const [presence, subscriptions, releases] = await Promise.all([
    allUsers.length
      ? client.from('user_presence_days').select('user_id, last_seen_at').in('user_id', allUsers).gte('day', new Date(now.getTime() - 90 * DAY_MS).toISOString().slice(0, 10))
      : Promise.resolve({ data: [] }),
    ownerIds.length ? client.from('subscriptions').select('user_id, plan, expires_at').in('user_id', ownerIds) : Promise.resolve({ data: [] }),
    artistRows.length
      ? client.from('releases').select('artist_id, release_date').in('artist_id', artistRows.map((row) => row.id)).is('deleted_at', null).gte('release_date', monthStart).lt('release_date', monthEnd)
      : Promise.resolve({ data: [] }),
  ]);
  const lastSeenByUser = new Map<string, string>();
  for (const row of (presence.data || []) as Array<{ user_id: string; last_seen_at: string }>) {
    const current = lastSeenByUser.get(row.user_id);
    if (!current || row.last_seen_at > current) lastSeenByUser.set(row.user_id, row.last_seen_at);
  }
  const subByUser = new Map(((subscriptions.data || []) as Array<{ user_id: string; plan: string | null; expires_at: string | null }>).map((row) => [row.user_id, row]));
  const releasesByWorkspace = new Map<string, number>();
  for (const row of (releases.data || []) as Array<{ artist_id: string }>) {
    const workspaceId = workspaceByArtist.get(row.artist_id);
    if (workspaceId) releasesByWorkspace.set(workspaceId, (releasesByWorkspace.get(workspaceId) || 0) + 1);
  }

  const rows: TeamHealthRow[] = paying.map((person) => {
    const workspaceId = person.linkedWorkspaceId as string;
    const users = Array.from(usersByWorkspace.get(workspaceId) || []);
    const lastActiveAt = users.map((id) => lastSeenByUser.get(id)).filter((iso): iso is string => Boolean(iso)).sort().pop() || null;
    const ownerId = ownerByWorkspace.get(workspaceId) || null;
    const subscription = ownerId ? subByUser.get(ownerId) : undefined;
    const plan = subscription?.plan || null;
    const tier = plan && isPricingTierId(plan) ? getTier(plan) : null;
    const renewsAt = subscription?.expires_at || null;
    return {
      personId: person.id,
      name: person.name,
      ownerUserId: person.ownerUserId,
      teamName: person.linkedTeamName,
      plan,
      planLabel: tier ? tier.label : null,
      monthlyNaira: tier?.monthlyPrice?.amount ?? null,
      lastActiveAt,
      releasesThisMonth: releasesByWorkspace.get(workspaceId) || 0,
      renewsAt,
      health: teamHealth({ lastActiveAt, renewsAt, state: person.linkedTeamState }, now),
    };
  });
  return byRisk(rows);
}

export type WeekView = {
  start: string;
  end: string;
  current: WeekNumbers;
  previous: Pick<WeekNumbers, 'newLeads' | 'forward' | 'back' | 'trialsStarted' | 'becamePaying' | 'lost'>;
  quietCount: number;
  quiet: Array<{ personId: string; name: string; stage: CrmStage; days: number; ownerUserId: string | null }>;
  funnel: FunnelStep[];
  drop: Drop | null;
  payingBySource: Array<{ source: CrmSource | null; count: number }>;
  becamePayingNaira: number;
  /** When the move log began, so the page can say weeks before it hold no moves. */
  movesSince: string | null;
};

/** Everything the "This week" page shows (#1485, decision 3). */
export async function loadWeek(client: SupabaseClient, start: string, now: Date = new Date()): Promise<WeekView> {
  const end = addDays(start, 7);
  const lookback = new Date(now.getTime() - MOVES_LOOKBACK_DAYS * DAY_MS).toISOString();
  const since = addDays(start, -7) < lookback ? addDays(start, -7) : lookback;
  const [people, moves, first] = await Promise.all([
    loadPeople(client),
    loadMoves(client, since),
    client.from('crm_stage_moves').select('moved_at').order('moved_at', { ascending: true }).limit(1),
  ]);
  const firstMove = ((first.data || []) as Array<{ moved_at: string }>)[0]?.moved_at;
  const asWeek: WeekPerson[] = people.map((person) => ({
    id: person.id,
    name: person.name,
    kind: person.kind,
    stage: person.stage,
    leadType: person.leadType,
    source: person.source,
    ownerUserId: person.ownerUserId,
    createdAt: person.createdAt,
    lastNoteAt: person.lastNoteAt,
    closedReason: person.closedReason,
  }));
  const current = weekNumbers(asWeek, moves, start, end);
  const previous = weekNumbers(asWeek, moves, addDays(start, -7), start);
  const quiet = quietLeads(asWeek, now);
  let becamePayingNaira = 0;
  if (current.becamePaying.length) {
    const health = await loadTeamHealth(client, people.filter((person) => current.becamePaying.includes(person.id)), now);
    becamePayingNaira = health.reduce((sum, row) => sum + (row.monthlyNaira || 0), 0);
  }
  return {
    start,
    end,
    current,
    previous: { newLeads: previous.newLeads, forward: previous.forward, back: previous.back, trialsStarted: previous.trialsStarted, becamePaying: previous.becamePaying, lost: previous.lost },
    quietCount: quiet.length,
    quiet: quiet.slice(0, 8).map((row) => ({ personId: row.person.id, name: row.person.name, stage: row.person.stage, days: row.days, ownerUserId: row.person.ownerUserId })),
    funnel: funnel(asWeek, moves, now),
    drop: biggestDrop(asWeek, moves, now),
    payingBySource: payingBySource(asWeek),
    becamePayingNaira,
    movesSince: firstMove ? new Date(firstMove).toISOString() : null,
  };
}

// ── Follow-up draft ──────────────────────────────────────────────────────────

/** Writes a follow-up from their notes (#1485, decision 4). Never sends it; records that a draft was made. */
export async function draftFollowup(
  client: SupabaseClient,
  input: { personId: string; channel: DraftChannel; author: CrmTeamMember }
): Promise<{ ok: true; message: string; noteCount: number } | { ok: false; error: string }> {
  const person = await loadPerson(client, input.personId);
  if (!person) return { ok: false, error: 'That person is gone.' };
  const { data } = await client
    .from('crm_notes')
    .select('id, person_id, author_user_id, source, body, created_at')
    .eq('person_id', person.id)
    .not('source', 'in', '(stage,draft)')
    .order('created_at', { ascending: false })
    .limit(20);
  const notes: AskNote[] = ((data || []) as Record<string, unknown>[]).map(toNote).map((note, index) => ({
    ref: `n${index + 1}`,
    person: person.name,
    date: noteDate(note.createdAt),
    author: 'team',
    text: note.body,
  }));
  if (!notes.length) return { ok: false, error: 'Add a note about them first. The draft is written from their notes.' };
  const message = await callCrmAi(client, {
    actorUserId: input.author.userId,
    messages: buildDraftMessages({
      personName: person.name,
      company: person.company,
      role: person.role,
      stage: CRM_STAGE_LABEL[person.stage],
      writerName: input.author.name.split(' ')[0],
      channel: input.channel,
      notes,
    }),
    schema: CRM_DRAFT_SCHEMA,
    parse: parseDraft,
    maxOutputTokens: 600,
  });
  if (!message) return { ok: false, error: 'Could not write a draft just now. Your notes are safe. Try again in a minute.' };
  await client.from('crm_notes').insert({
    person_id: person.id,
    author_user_id: input.author.userId,
    source: 'draft',
    body: `Drafted a ${input.channel === 'whatsapp' ? 'WhatsApp message' : 'email'}. Not sent from the CRM.`,
  });
  return { ok: true, message, noteCount: notes.length };
}

// ── Round and rate ───────────────────────────────────────────────────────────

export async function readRoundAndRate(client: SupabaseClient): Promise<{ round: RoundSettings; ngnPerUsd: number | null; rateUpdatedAt: string | null }> {
  const [roundRow, runway] = await Promise.all([
    client.from('app_settings').select('value_json').eq('key', ROUND_SETTINGS_KEY).maybeSingle(),
    readRunwaySettings(client, new Date()),
  ]);
  return {
    round: readRound((roundRow.data as { value_json?: unknown } | null)?.value_json ?? null),
    ngnPerUsd: runway.settings?.ngnPerUsd ?? null,
    rateUpdatedAt: runway.settings?.updatedAt ?? null,
  };
}

export async function saveRound(client: SupabaseClient, round: RoundSettings): Promise<boolean> {
  const result = await client.from('app_settings').upsert({ key: ROUND_SETTINGS_KEY, value_json: round }, { onConflict: 'key' });
  return !result.error;
}

// ── Reminders ────────────────────────────────────────────────────────────────

export function lagosDayRange(day: string): { start: string; end: string } {
  const start = Date.parse(`${day}T00:00:00+01:00`);
  return { start: new Date(start).toISOString(), end: new Date(start + DAY_MS).toISOString() };
}

export { isOpenStage, isCrmStage };
