// Each project type's own fields, stored in `projects.details` (jsonb) and
// checked ONLY here (#1389, docs/notes/2026-12-04-projects-architecture.md).
//
// Structured, not free text: every field has a kind, a range and a cap.
// Unknown keys are dropped, a wrong value is refused with the field's name,
// and `null` means "clear this field". Money is whole kobo, typed in by the
// team: nothing here charges or sends money (decision 4, 4 Dec 2026).

import type { ProjectType } from './types';
import {
  SHOW_CAREER_STAGES,
  SHOW_CROWDS,
  SHOW_ROOMS,
  SHOW_SETUPS,
  SHOW_SLOTS,
  SHOW_STYLES,
} from '../shows/playbook';
import { DEBRIEF_MOODS, DEBRIEF_TEXT_MAX } from '../shows/debrief';

type FieldKind =
  | { kind: 'int'; min: number; max: number }
  | { kind: 'kobo' }
  | { kind: 'text'; max: number }
  | { kind: 'date' }
  | { kind: 'time' }
  | { kind: 'uuid' }
  | { kind: 'choice'; options: readonly string[] }
  /** An https link, for a video cut shared on Frame.io, Drive or similar. */
  | { kind: 'url' };

const MAX_KOBO = 1_000_000_000_000_000; // ₦10 trillion: a typo guard, not a limit anyone meets.

const FIELDS: Record<ProjectType, Record<string, FieldKind>> = {
  idea: {},
  song: {
    bpm: { kind: 'int', min: 40, max: 250 },
    music_key: { kind: 'text', max: 16 },
    split_signed: { kind: 'int', min: 0, max: 50 },
    split_total: { kind: 'int', min: 0, max: 50 },
  },
  video: {
    shoot_date: { kind: 'date' },
    shoot_place: { kind: 'text', max: 120 },
    call_time: { kind: 'time' },
    director: { kind: 'text', max: 80 },
    director_person_id: { kind: 'uuid' },
    budget_kobo: { kind: 'kobo' },
    spent_kobo: { kind: 'kobo' },
    // One link per cut (mock screen 4's tabs). Video files are far too big to
    // upload here, and teams already share cuts as links.
    treatment_url: { kind: 'url' },
    rough_cut_url: { kind: 'url' },
    final_url: { kind: 'url' },
    vertical_url: { kind: 'url' },
  },
  deal: {
    brand: { kind: 'text', max: 80 },
    contact: { kind: 'text', max: 80 },
    contact_person_id: { kind: 'uuid' },
    next_due: { kind: 'date' },
    next_due_label: { kind: 'text', max: 120 },
    fee_kobo: { kind: 'kobo' },
    paid_kobo: { kind: 'kobo' },
    invoice_note: { kind: 'text', max: 200 },
    exclusive_until: { kind: 'date' },
    exclusive_note: { kind: 'text', max: 200 },
  },
  // The show facts Chappi tailors its prep plan to (#1623). Each choice is
  // one of the playbook's own tags, so a stored value always matches a tip.
  show: {
    show_date: { kind: 'date' },
    show_time: { kind: 'time' },
    venue: { kind: 'text', max: 120 },
    set_minutes: { kind: 'int', min: 5, max: 240 },
    room: { kind: 'choice', options: SHOW_ROOMS },
    crowd: { kind: 'choice', options: SHOW_CROWDS },
    slot: { kind: 'choice', options: SHOW_SLOTS },
    setup: { kind: 'choice', options: SHOW_SETUPS },
    career_stage: { kind: 'choice', options: SHOW_CAREER_STAGES },
    style: { kind: 'choice', options: SHOW_STYLES },
    // The debrief the morning after (#1678, lib/shows/debrief.ts).
    debrief_mood: { kind: 'choice', options: DEBRIEF_MOODS },
    debrief_worked: { kind: 'text', max: DEBRIEF_TEXT_MAX },
    debrief_change: { kind: 'text', max: DEBRIEF_TEXT_MAX },
  },
};

/** What each field is called in an error a person reads. */
const LABEL: Record<string, string> = {
  bpm: 'Tempo',
  music_key: 'Key',
  split_signed: 'Signed',
  split_total: 'People on the split',
  shoot_date: 'Shoot day',
  shoot_place: 'Where',
  call_time: 'Call time',
  director: 'Director',
  director_person_id: 'Director',
  budget_kobo: 'Budget',
  spent_kobo: 'Spent',
  treatment_url: 'Treatment link',
  rough_cut_url: 'Rough cut link',
  final_url: 'Final link',
  vertical_url: '9:16 link',
  brand: 'Brand',
  contact: 'Contact',
  contact_person_id: 'Contact',
  next_due: 'Due date',
  next_due_label: 'What is due',
  fee_kobo: 'Fee',
  paid_kobo: 'Paid',
  invoice_note: 'Invoice note',
  exclusive_until: 'Exclusive until',
  exclusive_note: 'Exclusivity note',
  show_date: 'Show day',
  show_time: 'Set time',
  venue: 'Venue',
  set_minutes: 'Set length',
  room: 'Room',
  crowd: 'Crowd',
  slot: 'Slot',
  setup: 'How you perform',
  career_stage: 'Where you are',
  style: 'Your style',
};

export type ProjectDetails = Record<string, string | number>;
/** A change to details: a value sets a field, `null` clears it. */
export type ProjectDetailsPatch = Record<string, string | number | null>;

export type ParseResult =
  | { ok: true; details: ProjectDetailsPatch }
  | { ok: false; field: string; error: string };

/** Only https links: never javascript: or a plain http page. */
function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname);
  } catch {
    return false;
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRealDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/** One field: the clean value, `undefined` to drop it (empty text), or an error. */
function checkField(spec: FieldKind, value: unknown): { value?: string | number; error?: string } {
  switch (spec.kind) {
    case 'int':
      if (typeof value !== 'number' || !Number.isInteger(value)) return { error: 'must be a whole number' };
      if (value < spec.min || value > spec.max) return { error: `must be between ${spec.min} and ${spec.max}` };
      return { value };
    case 'kobo':
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > MAX_KOBO) {
        return { error: 'must be an amount in kobo' };
      }
      return { value };
    case 'text': {
      if (typeof value !== 'string') return { error: 'must be text' };
      const trimmed = value.trim();
      if (trimmed.length > spec.max) return { error: `must be ${spec.max} characters or fewer` };
      return trimmed ? { value: trimmed } : {};
    }
    case 'date':
      if (typeof value !== 'string' || !isRealDate(value)) return { error: 'must be a date like 2026-12-14' };
      return { value };
    case 'time':
      if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return { error: 'must be a time like 07:00' };
      return { value };
    case 'uuid':
      if (typeof value !== 'string' || !UUID_RE.test(value)) return { error: 'must be an id' };
      return { value: value.toLowerCase() };
    case 'choice':
      if (typeof value !== 'string' || !spec.options.includes(value)) return { error: 'is not one of the choices' };
      return { value };
    case 'url': {
      if (typeof value !== 'string') return { error: 'must be a link' };
      const trimmed = value.trim();
      if (!trimmed) return {};
      if (trimmed.length > 500) return { error: 'must be 500 characters or fewer' };
      return isHttpsUrl(trimmed) ? { value: trimmed } : { error: 'must be a link starting with https://' };
    }
  }
}

/** Checks a change to a project's details. Unknown keys are dropped. */
export function parseProjectDetails(type: ProjectType, input: unknown): ParseResult {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, field: 'details', error: 'details must be an object' };
  }
  const fields = FIELDS[type];
  const out: ProjectDetailsPatch = {};
  for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
    const spec = fields[key];
    if (!spec) continue;
    if (raw === null) {
      out[key] = null;
      continue;
    }
    const checked = checkField(spec, raw);
    if (checked.error) return { ok: false, field: key, error: `${LABEL[key] ?? key} ${checked.error}` };
    if (checked.value !== undefined) out[key] = checked.value;
  }
  const signed = out.split_signed;
  const total = out.split_total;
  if (typeof signed === 'number' && typeof total === 'number' && signed > total) {
    return { ok: false, field: 'split_signed', error: 'More people cannot sign than are on the split.' };
  }
  return { ok: true, details: out };
}

/** Applies a checked change to stored details: values set, `null` removes. */
export function mergeProjectDetails(current: ProjectDetails, patch: ProjectDetailsPatch): ProjectDetails {
  const next: ProjectDetails = { ...current };
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete next[key];
    else next[key] = value;
  }
  return next;
}

/** Reads stored details for display: every field rechecked, anything bad
 *  dropped, never a failure. A page must still open if a row holds junk. */
export function readProjectDetails(type: ProjectType, stored: unknown): ProjectDetails {
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};
  const fields = FIELDS[type];
  const out: ProjectDetails = {};
  for (const [key, raw] of Object.entries(stored as Record<string, unknown>)) {
    const spec = fields[key];
    if (!spec || raw === null) continue;
    const checked = checkField(spec, raw);
    if (checked.value !== undefined) out[key] = checked.value;
  }
  return out;
}
