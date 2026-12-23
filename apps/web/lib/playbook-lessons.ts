/**
 * Lessons after a release (2026-12-02, #1477, mock screens 4 and 6).
 *
 * A week after release day the AI offers the team ONE lesson from that rollout,
 * built only from what the app actually saw: how activities went (the
 * "Done. How did it go?" answers and their notes), which key activities ran
 * late or on time, and the post-release review's "change next time" answer.
 * The mock's "540 link clicks" cannot be real (Urganize reads no streaming or
 * link data), so a lesson never carries a number the app did not record.
 *
 * Pure rules only (no IO), tested in playbook-lessons.test.ts. The database
 * side is lib/playbook-lessons-server.ts. Founder decisions (29 Nov):
 *  - a saved lesson stays with the team and is used in that team's answers;
 *  - sharing with Urganize is off until the person ticks the box;
 *  - a shared lesson reaches /admin/playbooks with names and numbers removed,
 *    and only becomes a card if an admin adds it as a draft.
 */

import { isPlaybookArea, PLAYBOOK_AREA_LABELS, type PlaybookArea } from './playbooks';

/** Offered from this many days after release day... */
export const LESSON_OPENS_AFTER_DAYS = 7;
/** ...until this many. Older rollouts are not worth interrupting a chat for. */
export const LESSON_CLOSES_AFTER_DAYS = 60;
export const LESSON_TITLE_MAX = 120;
export const LESSON_BODY_MAX = 280;
/** How many saved lessons a team's chat answers read at most. */
export const MAX_TEAM_LESSONS_IN_PROMPT = 5;

export type LessonStatus = 'suggested' | 'saved' | 'dismissed';
export type LessonShareStatus = 'none' | 'pending' | 'added' | 'dismissed';

export type Lesson = {
  id: string;
  releaseId: string;
  releaseTitle: string;
  area: PlaybookArea;
  title: string;
  body: string;
  status: LessonStatus;
};

/** One thing the app saw happen on the rollout. */
export type LessonSignal =
  | { kind: 'change'; text: string }
  | { kind: 'not_to_plan'; task: string; note: string }
  | { kind: 'went_well'; task: string; note: string }
  | { kind: 'late'; task: string; daysLate: number }
  | { kind: 'on_time'; task: string };

export type LessonDraft = { area: PlaybookArea; title: string; body: string };

// ---------------------------------------------------------------------------
// When to offer
// ---------------------------------------------------------------------------

function utcDay(value: string | null | undefined): number | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  const epoch = Date.UTC(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, Number(value.slice(8, 10)));
  return Number.isNaN(epoch) ? null : epoch;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function daysSinceRelease(releaseDate: string | null | undefined, now: Date = new Date()): number | null {
  const day = utcDay(releaseDate);
  if (day === null) return null;
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((today - day) / DAY_MS);
}

/** True when a rollout is old enough, recent enough, real, and gave us something to learn from. */
export function isLessonDue(input: {
  releaseDate: string | null | undefined;
  status: string | null | undefined;
  metadata: unknown;
  signalCount: number;
  now?: Date;
}): boolean {
  const days = daysSinceRelease(input.releaseDate, input.now);
  if (days === null || days < LESSON_OPENS_AFTER_DAYS || days > LESSON_CLOSES_AFTER_DAYS) return false;
  if (input.status === 'archived') return false;
  const meta = input.metadata && typeof input.metadata === 'object' ? (input.metadata as Record<string, unknown>) : {};
  if (meta.test_release === true) return false;
  return input.signalCount > 0;
}

// ---------------------------------------------------------------------------
// Signals
// ---------------------------------------------------------------------------

export type LessonTask = {
  id: string;
  title: string;
  status: string;
  dueDate: string | null;
  completedAt: string | null;
  planKey?: boolean | null;
};

export type LessonOutcome = { taskId: string; outcome: string; note: string | null };

const oneLine = (value: string) => value.replace(/\s+/g, ' ').replace(/\s*[—–]\s*/g, ', ').trim();

/**
 * The signals in the order a lesson should draw on them: what the team said to
 * change, then activities that went badly or well with a note, then key
 * activities that ran late, then key activities that were on time.
 */
export function buildLessonSignals(input: {
  tasks: readonly LessonTask[];
  outcomes: readonly LessonOutcome[];
  changeAnswer: string | null | undefined;
}): LessonSignal[] {
  const signals: LessonSignal[] = [];
  const change = input.changeAnswer ? oneLine(input.changeAnswer) : '';
  if (change) signals.push({ kind: 'change', text: change });

  const byId = new Map(input.tasks.map((task) => [task.id, task]));
  const withNotes = input.outcomes.filter((outcome) => outcome.note && oneLine(outcome.note) && byId.has(outcome.taskId));
  for (const kind of ['not_to_plan', 'went_well'] as const) {
    for (const outcome of withNotes.filter((item) => item.outcome === kind)) {
      signals.push({ kind, task: byId.get(outcome.taskId)!.title, note: oneLine(outcome.note!) });
    }
  }

  const live = input.tasks.filter((task) => task.status !== 'cancelled' && task.status !== 'archived');
  const key = live.some((task) => task.planKey === true) ? live.filter((task) => task.planKey === true) : live;
  for (const task of key) {
    const due = utcDay(task.dueDate);
    const done = utcDay(task.completedAt);
    if (task.status !== 'done' || due === null || done === null) continue;
    const lateBy = Math.round((done - due) / DAY_MS);
    if (lateBy >= 2) signals.push({ kind: 'late', task: task.title, daysLate: lateBy });
  }
  const late = signals.filter((signal) => signal.kind === 'late') as Array<Extract<LessonSignal, { kind: 'late' }>>;
  late.sort((a, b) => b.daysLate - a.daysLate);
  const rest = signals.filter((signal) => signal.kind !== 'late');
  const onTime: LessonSignal[] = key
    .filter((task) => {
      const due = utcDay(task.dueDate);
      const done = utcDay(task.completedAt);
      return task.status === 'done' && due !== null && done !== null && done <= due;
    })
    .map((task) => ({ kind: 'on_time', task: task.title }));
  return [...rest, ...late, ...onTime];
}

/** On-time work alone is not a lesson: everything going to plan teaches nothing new. */
export const hasLessonWorthySignal = (signals: readonly LessonSignal[]): boolean =>
  signals.some((signal) => signal.kind !== 'on_time');

// ---------------------------------------------------------------------------
// Area
// ---------------------------------------------------------------------------

const AREA_WORDS: Array<[PlaybookArea, RegExp]> = [
  ['negotiation', /\b(fee|deal|contract|negotiat|split|advance|rate|paid|payment)/i],
  ['design', /\b(cover|artwork|art\b|design|visual|photo|video|shoot|graphic)/i],
  ['community', /\b(fan|community|comment|whatsapp|street team|listening party)/i],
  ['brand_strategy', /\b(brand|image|story|bio|lane|name)/i],
  ['music_business', /\b(distribut|upload|isrc|upc|royalt|metadata|publish|label|dsp|stores?)\b/i],
  ['promotion', /\b(playlist|pitch|curator|radio|dj|blog|press|interview|influencer|tiktok|teaser)/i],
  ['marketing', /\b(post|ads?|campaign|content|instagram|snippet|launch|presave|pre-save)/i],
];

/** A best guess when the model is off. Operations is the honest default: it is about running the plan. */
export function guessLessonArea(text: string): PlaybookArea {
  for (const [area, pattern] of AREA_WORDS) if (pattern.test(text)) return area;
  return 'operations';
}

// ---------------------------------------------------------------------------
// The lesson itself
// ---------------------------------------------------------------------------

function cap(text: string, max: number): string {
  const clean = oneLine(text);
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, '')}…`;
}

const sentence = (text: string) => {
  const clean = oneLine(text);
  if (!clean) return clean;
  const upper = clean[0].toUpperCase() + clean.slice(1);
  return /[.!?…]$/.test(upper) ? upper : `${upper}.`;
};

/** The no-AI lesson, built from the strongest signal. Null when there is nothing worth saying. */
export function buildTemplateLesson(signals: readonly LessonSignal[]): LessonDraft | null {
  const first = signals.find((signal) => signal.kind !== 'on_time');
  if (!first) return null;
  switch (first.kind) {
    case 'change':
      return {
        area: guessLessonArea(first.text),
        title: cap(sentence(first.text).replace(/\.$/, ''), LESSON_TITLE_MAX),
        body: 'This is what your team said it would change after this release.',
      };
    case 'not_to_plan':
      return {
        area: guessLessonArea(`${first.task} ${first.note}`),
        title: cap(`Plan ${first.task.toLowerCase()} differently next time`, LESSON_TITLE_MAX),
        body: cap(`It did not go to plan: ${first.note}`, LESSON_BODY_MAX),
      };
    case 'went_well':
      return {
        area: guessLessonArea(`${first.task} ${first.note}`),
        title: cap(`Do ${first.task.toLowerCase()} the same way again`, LESSON_TITLE_MAX),
        body: cap(`It went well: ${first.note}`, LESSON_BODY_MAX),
      };
    case 'late':
      return {
        area: guessLessonArea(first.task),
        title: cap(`Start ${first.task.toLowerCase()} earlier`, LESSON_TITLE_MAX),
        body: `It finished ${first.daysLate} days after it was due on this release.`,
      };
  }
}

function describeSignal(signal: LessonSignal): string {
  switch (signal.kind) {
    case 'change':
      return `The team said to change next time: ${signal.text}`;
    case 'not_to_plan':
      return `Did not go to plan: ${signal.task}. Their note: ${signal.note}`;
    case 'went_well':
      return `Went well: ${signal.task}. Their note: ${signal.note}`;
    case 'late':
      return `Finished ${signal.daysLate} days late: ${signal.task}`;
    case 'on_time':
      return `On time: ${signal.task}`;
  }
}

export function buildLessonAiMessages(input: {
  releaseTitle: string;
  signals: readonly LessonSignal[];
}): Array<{ role: 'system' | 'user'; content: string }> {
  const areas = Object.entries(PLAYBOOK_AREA_LABELS)
    .map(([key, label]) => `${key} (${label})`)
    .join(', ');
  const system = [
    'You are Chappi, the assistant in Urganize, the operating system for independent music careers.',
    'A release came out a week ago. From what happened, write ONE lesson the team should remember for the next release.',
    'Pick the single most useful thing. Ground it only in the facts given; never invent numbers, results or names.',
    'title: an instruction for next time, under 80 characters, like "Brief the designer three weeks before release".',
    'why: one plain sentence under 200 characters saying what happened on this release that taught it.',
    `area: one of ${areas}.`,
    'Plain words a 12-year-old understands. No emojis, no em dashes, no markdown, no praise words.',
    'Respond with JSON only: {"area": string, "title": string, "why": string}.',
  ].join('\n');
  const user = [
    `Release: ${input.releaseTitle}`,
    'What happened:',
    ...input.signals.slice(0, 12).map((signal) => `- ${describeSignal(signal)}`),
  ].join('\n');
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

export function parseLessonAiResponse(raw: string): LessonDraft | null {
  const unfenced = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    const parsed = JSON.parse(unfenced) as { area?: unknown; title?: unknown; why?: unknown };
    if (!isPlaybookArea(parsed.area)) return null;
    if (typeof parsed.title !== 'string' || typeof parsed.why !== 'string') return null;
    const title = cap(parsed.title.replace(/[*_#`]/g, ''), LESSON_TITLE_MAX).replace(/\.$/, '');
    const body = cap(sentence(parsed.why.replace(/[*_#`]/g, '')), LESSON_BODY_MAX);
    if (title.length < 3 || !body) return null;
    return { area: parsed.area, title, body };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Sharing: names and numbers out
// ---------------------------------------------------------------------------

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The copy Urganize sees when a team ticks "share". Removes the artist and
 * release names, @handles, emails, links and every number, so nothing in it
 * points back at a team. An admin still reads it before it becomes anything.
 */
export function anonymizeLesson(
  lesson: { title: string; body: string },
  names: { artistName?: string | null; releaseTitle?: string | null; extra?: readonly string[] }
): { title: string; body: string } {
  const replacements: Array<[string, string]> = [];
  for (const name of names.extra ?? []) replacements.push([name, 'the team']);
  if (names.releaseTitle) replacements.push([names.releaseTitle, 'the release']);
  if (names.artistName) replacements.push([names.artistName, 'the artist']);
  replacements.sort((a, b) => b[0].length - a[0].length);

  const scrub = (text: string) => {
    let out = text;
    for (const [name, replacement] of replacements) {
      const trimmed = name.trim();
      if (trimmed.length < 2) continue;
      out = out.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegex(trimmed)}(?=$|[^\\p{L}\\p{N}])`, 'giu'), `$1${replacement}`);
    }
    out = out
      .replace(/https?:\/\/\S+|www\.\S+/gi, '')
      .replace(/\S+@\S+\.\S+/g, '')
      .replace(/@[\w.]+/g, '')
      .replace(/[₦$£€]?\s?\d[\d,.:]*\s?(%|k|m|days?|weeks?|hours?|am|pm)?/gi, ' ')
      .replace(/\s+([,.;:!?])/g, '$1')
      .replace(/\(\s*\)/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return out;
  };
  return { title: cap(scrub(lesson.title), LESSON_TITLE_MAX), body: cap(scrub(lesson.body), LESSON_BODY_MAX) };
}

// ---------------------------------------------------------------------------
// Save or not now
// ---------------------------------------------------------------------------

export type LessonDecision = { action: 'save'; share: boolean } | { action: 'dismiss' };

export function validateLessonDecision(raw: unknown): { ok: true; value: LessonDecision } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Send an action.' };
  const body = raw as { action?: unknown; share?: unknown };
  if (body.action === 'dismiss') return { ok: true, value: { action: 'dismiss' } };
  if (body.action === 'save') {
    if (body.share !== undefined && typeof body.share !== 'boolean') return { ok: false, error: 'share must be true or false.' };
    return { ok: true, value: { action: 'save', share: body.share === true } };
  }
  return { ok: false, error: 'action must be save or dismiss.' };
}

// ---------------------------------------------------------------------------
// What the model reads
// ---------------------------------------------------------------------------

/** The team's saved lessons, added to the chat's instructions. Empty with none. */
export function teamLessonsPromptBlock(lessons: ReadonlyArray<{ title: string; body: string; area: PlaybookArea }>): string {
  if (lessons.length === 0) return '';
  const body = lessons
    .slice(0, MAX_TEAM_LESSONS_IN_PROMPT)
    .map((lesson) => `- ${lesson.title} (${PLAYBOOK_AREA_LABELS[lesson.area]}): ${lesson.body}`)
    .join('\n');
  return [
    '## What this team learned from its own releases',
    'The team saved these lessons after past releases. When a question touches one, follow it and you may mention that it is what they learned last time. Do not bring them up when they do not fit.',
    body,
  ].join('\n\n');
}
