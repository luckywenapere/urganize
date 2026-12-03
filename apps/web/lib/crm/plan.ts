// The CRM box, last pass: what to do with each person (#1485). Pure, no IO.
//
// Rules first, then the model's proposal, then these checks:
//  - an email or phone that is already in the CRM updates that person
//  - a name alone updates only when exactly one person has that name; when
//    two or more do, it asks ("Which Tunde?") and never guesses
//  - a new name makes a new person
//  - no name at all saves nothing (the note goes to To check)
// A pasted chat or email always comes back as a tick list before anything
// is saved.

import { normalizeEmail, normalizeName, normalizePhone } from '@/lib/person-identity';
import { resolveMention, type CrmReading, type CrmTeammate } from './read';
import { cleanAmount, cleanDueOn, cleanDueTime, cleanText, type CrmSort, type SortCandidate } from './sort';
import { NOTE_SOURCES, isCrmKind, isCrmStage, isLeadType, stageFitsKind, type CrmKind, type CrmSource, type CrmStage, type LeadType } from './stages';

/** What the CRM already knows about a person, enough to match a note to them. */
export type KnownPerson = {
  id: string;
  name: string;
  company: string | null;
  kind: CrmKind;
  stage: CrmStage;
  email: string | null;
  phone: string | null;
};

export type PlanTarget =
  | { type: 'existing'; personId: string; why: 'email' | 'phone' | 'name' }
  | { type: 'new' }
  | { type: 'ask'; options: string[] };

export type PlanFollowup = {
  include: boolean;
  title: string;
  dueOn: string;
  dueTime: string | null;
  assigneeUserId: string;
};

export type PlanItem = {
  key: string;
  include: boolean;
  target: PlanTarget;
  name: string;
  company: string | null;
  kind: CrmKind;
  /** Leads only. */
  leadType: LeadType | null;
  /** Only the sources a note can set; the CRM sets waitlist, feedback and app sign-up itself. */
  source: CrmSource | null;
  /** A name; the save matches it to a person, or adds them as a New lead. */
  introducedBy: string | null;
  role: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  metAt: string | null;
  stage: CrmStage | null;
  amountUsd: number | null;
  note: string;
  followup: PlanFollowup | null;
};

export type CrmPlan =
  | { status: 'save'; items: PlanItem[] }
  | { status: 'review'; items: PlanItem[] }
  | { status: 'check'; reason: 'no_name' };

const firstWord = (name: string): string => normalizeName(name).split(' ')[0] || '';

/** People whose whole name matches; failing that, a one-word name matched on first names. */
export function peopleNamed(name: string, people: KnownPerson[]): KnownPerson[] {
  const key = normalizeName(name);
  if (!key) return [];
  const exact = people.filter((person) => normalizeName(person.name) === key);
  if (exact.length) return exact;
  if (key.includes(' ')) {
    // "Tunde B" or "Seyi M.": a first name plus an initial still points at first names.
    const [first, rest] = [key.split(' ')[0], key.split(' ').slice(1).join(' ').replace(/\./g, '')];
    if (rest.length > 1) return [];
    return people.filter((person) => {
      const parts = normalizeName(person.name).split(' ');
      return parts[0] === first && (!rest || (parts[1] || '').startsWith(rest));
    });
  }
  return people.filter((person) => firstWord(person.name) === key);
}

/**
 * Who in the CRM the text might be about, for the model to choose from: anyone
 * whose email or phone is in it, whose whole name is in it, or whose first name
 * is a word in it.
 */
export function findCandidates(reading: Pick<CrmReading, 'text' | 'emails' | 'phones'>, people: KnownPerson[], max = 25): SortCandidate[] {
  const text = ` ${normalizeName(reading.text).replace(/[^a-z0-9@+ ]+/g, ' ')} `;
  const scored: Array<{ person: KnownPerson; score: number }> = [];
  for (const person of people) {
    let score = 0;
    if (person.email && reading.emails.includes(person.email)) score = 3;
    else if (person.phone && reading.phones.includes(person.phone)) score = 3;
    else {
      const full = normalizeName(person.name);
      const first = firstWord(person.name);
      if (full && text.includes(` ${full} `)) score = 2;
      else if (first.length >= 2 && text.includes(` ${first} `)) score = 1;
    }
    if (score) scored.push({ person, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, max).map(({ person }, index) => ({
    ref: `c${index + 1}`,
    personId: person.id,
    name: person.name,
    company: person.company,
    kind: person.kind,
    stage: person.stage,
  }));
}

function pickTarget(
  input: { match: string | null; name: string | null; email: string | null; phone: string | null },
  candidates: SortCandidate[],
  people: KnownPerson[]
): { target: PlanTarget; known: KnownPerson | null } | null {
  if (input.email) {
    const byEmail = people.find((person) => person.email === input.email);
    if (byEmail) return { target: { type: 'existing', personId: byEmail.id, why: 'email' }, known: byEmail };
  }
  if (input.phone) {
    const byPhone = people.find((person) => person.phone === input.phone);
    if (byPhone) return { target: { type: 'existing', personId: byPhone.id, why: 'phone' }, known: byPhone };
  }
  const candidate = input.match ? candidates.find((entry) => entry.ref === input.match) : undefined;
  const name = input.name || candidate?.name || null;
  if (!name) return null;

  const named = peopleNamed(name, people);
  if (named.length === 1 && (!candidate || named[0].id === candidate.personId)) {
    return { target: { type: 'existing', personId: named[0].id, why: 'name' }, known: named[0] };
  }
  if (named.length > 1) {
    const options = named.map((person) => person.id);
    if (candidate && !options.includes(candidate.personId)) options.unshift(candidate.personId);
    return { target: { type: 'ask', options }, known: null };
  }
  if (candidate) {
    // The model says it is someone whose name does not match what was written.
    return { target: { type: 'ask', options: [candidate.personId] }, known: null };
  }
  return { target: { type: 'new' }, known: null };
}

export function buildCrmPlan(input: {
  reading: CrmReading;
  sort: CrmSort;
  candidates: SortCandidate[];
  people: KnownPerson[];
  authorUserId: string;
  team: CrmTeammate[];
}): CrmPlan {
  const { reading, sort, candidates, people, authorUserId, team } = input;
  const mention = reading.mentions.map((word) => resolveMention(word, team)).find(Boolean) || null;
  const assigneeUserId = mention?.userId || authorUserId;
  const single = sort.people.length === 1;

  const items: PlanItem[] = [];
  const used = new Set<string>();
  sort.people.forEach((proposed, index) => {
    // With one person, the emails and phones the rules found are theirs.
    const email = proposed.email || (single && reading.emails.length === 1 ? reading.emails[0] : null);
    const phone = proposed.phone || (single && reading.phones.length === 1 ? reading.phones[0] : null);
    const picked = pickTarget({ match: proposed.match, name: proposed.name, email, phone }, candidates, people);
    if (!picked) return;
    if (picked.target.type === 'existing') {
      if (used.has(picked.target.personId)) return;
      used.add(picked.target.personId);
    }

    const known = picked.known;
    const kind: CrmKind = known ? known.kind : proposed.kind || 'lead';
    let stage: CrmStage | null = proposed.stage && stageFitsKind(kind, proposed.stage) ? proposed.stage : null;
    if (known && stage === known.stage) stage = null;
    if (!known && !stage) stage = 'new';

    const note =
      reading.mode === 'note' && single ? reading.text : proposed.note || reading.text.slice(0, 1200);

    items.push({
      key: `p${index + 1}`,
      include: true,
      target: picked.target,
      name: known ? known.name : proposed.name || people.find((p) => picked.target.type === 'ask' && p.id === picked.target.options[0])?.name || 'Someone',
      company: proposed.company,
      kind,
      leadType: kind === 'lead' ? proposed.leadType : null,
      source: proposed.source,
      introducedBy: proposed.introducedBy && normalizeName(proposed.introducedBy) !== normalizeName(proposed.name || '') ? proposed.introducedBy : null,
      role: proposed.role,
      email,
      phone,
      city: proposed.city,
      metAt: proposed.metAt,
      stage,
      amountUsd: kind === 'investor' ? proposed.amountUsd : null,
      note,
      followup: proposed.followup
        ? { include: true, ...proposed.followup, assigneeUserId }
        : null,
    });
  });

  if (!items.length) return { status: 'check', reason: 'no_name' };
  const needsReview = reading.mode === 'chat' || reading.mode === 'email' || items.some((item) => item.target.type === 'ask');
  return { status: needsReview ? 'review' : 'save', items };
}

/**
 * The items a person sends back after ticking or choosing, checked again here
 * because they come from the browser. Unknown people, teammates, kinds and
 * stages are dropped; an item still asking is refused.
 */
export function cleanPlanItems(
  raw: unknown,
  known: { personIds: ReadonlySet<string>; teamIds: ReadonlySet<string>; authorUserId: string; today: string }
): PlanItem[] | null {
  if (!Array.isArray(raw) || raw.length > 50) return null;
  const items: PlanItem[] = [];
  for (const [index, entry] of raw.entries()) {
    if (typeof entry !== 'object' || entry === null) return null;
    const row = entry as Record<string, unknown>;
    if (row.include === false) continue;
    const target = row.target as Record<string, unknown> | undefined;
    let cleanTarget: PlanTarget;
    if (target?.type === 'existing' && typeof target.personId === 'string' && known.personIds.has(target.personId)) {
      const why = target.why === 'email' || target.why === 'phone' ? target.why : 'name';
      cleanTarget = { type: 'existing', personId: target.personId, why };
    } else if (target?.type === 'new') {
      cleanTarget = { type: 'new' };
    } else {
      return null;
    }
    const name = cleanText(row.name, 160);
    if (!name && cleanTarget.type === 'new') return null;
    const kind: CrmKind = isCrmKind(row.kind) ? row.kind : 'lead';
    const stage = isCrmStage(row.stage) && stageFitsKind(kind, row.stage) ? row.stage : null;
    const note = cleanText(row.note, 20000);
    if (!note) return null;

    let followup: PlanFollowup | null = null;
    const rawFollowup = row.followup as Record<string, unknown> | null | undefined;
    if (rawFollowup && rawFollowup.include !== false) {
      const title = cleanText(rawFollowup.title, 300);
      const dueOn = cleanDueOn(rawFollowup.dueOn, known.today);
      const assignee =
        typeof rawFollowup.assigneeUserId === 'string' && known.teamIds.has(rawFollowup.assigneeUserId)
          ? rawFollowup.assigneeUserId
          : known.authorUserId;
      if (title && dueOn) {
        followup = { include: true, title, dueOn, dueTime: cleanDueTime(rawFollowup.dueTime), assigneeUserId: assignee };
      }
    }

    items.push({
      key: typeof row.key === 'string' ? row.key.slice(0, 20) : `p${index + 1}`,
      include: true,
      target: cleanTarget,
      name: name || '',
      company: cleanText(row.company, 160),
      kind,
      leadType: kind === 'lead' && isLeadType(row.leadType) ? row.leadType : null,
      source: typeof row.source === 'string' && (NOTE_SOURCES as readonly string[]).includes(row.source) ? (row.source as CrmSource) : null,
      introducedBy: cleanText(row.introducedBy, 160),
      role: cleanText(row.role, 160),
      email: normalizeEmail(row.email),
      phone: normalizePhone(row.phone),
      city: cleanText(row.city, 80),
      metAt: cleanText(row.metAt, 160),
      stage,
      amountUsd: kind === 'investor' ? cleanAmount(row.amountUsd) : null,
      note,
      followup,
    });
  }
  return items;
}
