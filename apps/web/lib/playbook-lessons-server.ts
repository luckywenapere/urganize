import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

import { isAiConfigured } from '@/lib/ai/provider';
import { legacyModelFor } from '@/lib/ai/model-router';
import { generateRoutedStructuredOutput } from '@/lib/ai/routed';
import { recordRequestUsage } from '@/lib/ai/usage-log-server';
import { createUsageCollector } from '@/lib/credits/embedded';
import { readStoredReview } from '@/lib/release-review';
import {
  anonymizeLesson,
  buildLessonAiMessages,
  buildLessonSignals,
  buildTemplateLesson,
  daysSinceRelease,
  hasLessonWorthySignal,
  LESSON_CLOSES_AFTER_DAYS,
  LESSON_OPENS_AFTER_DAYS,
  MAX_TEAM_LESSONS_IN_PROMPT,
  parseLessonAiResponse,
  type Lesson,
  type LessonDecision,
  type LessonDraft,
  type LessonOutcome,
  type LessonShareStatus,
  type LessonStatus,
  type LessonTask,
} from './playbook-lessons';
import { isPlaybookArea, PLAYBOOK_AREA_LABELS, type PlaybookArea } from './playbooks';
import { createPlaybookCard } from './playbooks-server';

/**
 * The database side of lessons after a release (#1477). Rules live in
 * ./playbook-lessons.ts. playbook_lessons has RLS on and no policies, so every
 * call here runs on the service-role client a route already authorised.
 */

const LESSONS = 'playbook_lessons';
const AI_LESSON_TIMEOUT_MS = 8_000;
/** How many recent rollouts one check looks at before giving up for this visit. */
const MAX_CANDIDATES = 3;

type LessonRow = {
  id: string;
  release_id: string;
  owner_user_id: string;
  area: string;
  title: string;
  body: string;
  status: string;
  share_status: string;
  shared_title: string | null;
  shared_body: string | null;
  created_at: string;
};

const LESSON_COLUMNS =
  'id, release_id, owner_user_id, area, title, body, status, share_status, shared_title, shared_body, created_at';

const STATUSES: readonly LessonStatus[] = ['suggested', 'saved', 'dismissed'];
const isMissingTable = (message: string) => /relation .* does not exist|could not find the table/i.test(message);

function rowToLesson(row: LessonRow, releaseTitle: string): Lesson | null {
  if (!isPlaybookArea(row.area)) return null;
  const status = STATUSES.find((value) => value === row.status);
  if (!status) return null;
  return {
    id: row.id,
    releaseId: row.release_id,
    releaseTitle,
    area: row.area,
    title: row.title,
    body: row.body,
    status,
  };
}

/** A rollout the caller can see, in the shape listVisibleReleases returns. */
export type LessonCandidate = {
  id: string;
  ownerUserId: string;
  title: string;
  artistName: string | null;
  releaseDate: string | null;
  status: string | null;
  metadata: unknown;
};

/** Newest first, released 7 to 60 days ago, not a test, not archived. */
export function pickLessonCandidates(releases: readonly LessonCandidate[], now: Date = new Date()): LessonCandidate[] {
  return releases
    .filter((release) => {
      const days = daysSinceRelease(release.releaseDate, now);
      if (days === null || days < LESSON_OPENS_AFTER_DAYS || days > LESSON_CLOSES_AFTER_DAYS) return false;
      if (release.status === 'archived') return false;
      const meta = release.metadata && typeof release.metadata === 'object' ? (release.metadata as Record<string, unknown>) : {};
      return meta.test_release !== true;
    })
    .sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''))
    .slice(0, MAX_CANDIDATES);
}

async function loadSignals(client: SupabaseClient, release: LessonCandidate) {
  const [tasksRead, outcomesRead] = await Promise.all([
    client.from('tasks').select('id,title,status,due_date,completed_at,metadata').eq('release_id', release.id),
    client.from('task_outcomes').select('task_id,outcome,note').eq('release_id', release.id),
  ]);
  if (tasksRead.error) throw new Error(tasksRead.error.message);
  const tasks: LessonTask[] = (tasksRead.data ?? []).map((row: Record<string, unknown>) => {
    const metadata = (row.metadata ?? null) as Record<string, unknown> | null;
    const planner = metadata && typeof metadata.planner === 'object' ? (metadata.planner as { key?: unknown }) : null;
    return {
      id: String(row.id),
      title: String(row.title ?? ''),
      status: String(row.status ?? 'todo'),
      dueDate: row.due_date ? String(row.due_date).slice(0, 10) : null,
      completedAt: row.completed_at ? String(row.completed_at).slice(0, 10) : null,
      planKey: typeof planner?.key === 'boolean' ? planner.key : null,
    };
  });
  // Outcomes add detail; a failed read leaves the lesson to the dates.
  const outcomes: LessonOutcome[] = outcomesRead.error
    ? []
    : (outcomesRead.data ?? []).map((row: Record<string, unknown>) => ({
        taskId: String(row.task_id),
        outcome: String(row.outcome),
        note: typeof row.note === 'string' ? row.note : null,
      }));
  const changeAnswer = readStoredReview(release.metadata).answers.change ?? null;
  return buildLessonSignals({ tasks, outcomes, changeAnswer });
}

async function writeLesson(input: {
  client: SupabaseClient;
  release: LessonCandidate;
  signals: ReturnType<typeof buildLessonSignals>;
  actorUserId: string;
}): Promise<LessonDraft | null> {
  const fallback = buildTemplateLesson(input.signals);
  if (!fallback || !isAiConfigured()) return fallback;
  const usage = createUsageCollector(legacyModelFor('outcome') ?? null);
  let draft: LessonDraft = fallback;
  try {
    draft = await generateRoutedStructuredOutput<LessonDraft>({
      surface: 'outcome',
      messages: buildLessonAiMessages({ releaseTitle: input.release.title, signals: input.signals }),
      timeoutMs: AI_LESSON_TIMEOUT_MS,
      maxRetries: 1,
      parse: parseLessonAiResponse,
      onUsage: usage.onUsage,
      onFailure: usage.onFailure,
    });
  } catch {
    // The template lesson stands.
  }
  await recordRequestUsage(input.client, {
    context: {
      requestId: randomUUID(),
      feature: 'outcome',
      workspaceId: null,
      ownerUserId: input.release.ownerUserId,
      actorUserId: input.actorUserId,
      releaseId: input.release.id,
    },
    calls: usage.calls,
    failures: usage.failures,
    creditsCharged: 0,
  }).catch(() => undefined);
  return draft;
}

/**
 * The lesson to show in the chat now, if any. Returns a lesson still waiting
 * for an answer, or writes one (once, ever, per rollout) for the newest rollout
 * that is due and has something to learn from. Null when there is nothing.
 */
export async function findOrCreateLessonSuggestion(input: {
  client: SupabaseClient;
  releases: readonly LessonCandidate[];
  actorUserId: string;
  now?: Date;
}): Promise<Lesson | null> {
  const candidates = pickLessonCandidates(input.releases, input.now);
  if (candidates.length === 0) return null;

  const existingRead = await input.client
    .from(LESSONS)
    .select(LESSON_COLUMNS)
    .in(
      'release_id',
      candidates.map((release) => release.id)
    );
  if (existingRead.error) {
    if (isMissingTable(existingRead.error.message)) return null;
    throw new Error(existingRead.error.message);
  }
  const existing = new Map(((existingRead.data as LessonRow[]) ?? []).map((row) => [row.release_id, row]));

  for (const release of candidates) {
    const row = existing.get(release.id);
    if (row) {
      if (row.status === 'suggested') return rowToLesson(row, release.title);
      continue;
    }
    const signals = await loadSignals(input.client, release);
    if (!hasLessonWorthySignal(signals)) continue;
    const draft = await writeLesson({ client: input.client, release, signals, actorUserId: input.actorUserId });
    if (!draft) continue;
    const inserted = await input.client
      .from(LESSONS)
      .insert({
        release_id: release.id,
        owner_user_id: release.ownerUserId,
        area: draft.area,
        title: draft.title,
        body: draft.body,
      })
      .select(LESSON_COLUMNS)
      .single();
    if (inserted.error) {
      // Two tabs raced: the other one's lesson is the lesson.
      const again = await input.client.from(LESSONS).select(LESSON_COLUMNS).eq('release_id', release.id).maybeSingle();
      const raced = again.data as LessonRow | null;
      return raced && raced.status === 'suggested' ? rowToLesson(raced, release.title) : null;
    }
    return rowToLesson(inserted.data as LessonRow, release.title);
  }
  return null;
}

export async function loadLessonRelease(
  client: SupabaseClient,
  lessonId: string
): Promise<{ releaseId: string; status: LessonStatus } | null> {
  const { data, error } = await client.from(LESSONS).select('release_id, status').eq('id', lessonId).maybeSingle();
  if (error || !data) return null;
  const status = STATUSES.find((value) => value === (data as { status: string }).status);
  return status ? { releaseId: String((data as { release_id: string }).release_id), status } : null;
}

/**
 * Saves or sets aside a suggested lesson. Sharing writes a copy with names and
 * numbers removed and puts it on the admin review list. Only a suggestion can
 * be answered: zero rows means it was already answered (another tab).
 */
export async function decideLesson(input: {
  client: SupabaseClient;
  userId: string;
  lessonId: string;
  decision: LessonDecision;
  release: { title: string; artistName: string | null };
}): Promise<boolean> {
  const now = new Date().toISOString();
  const update: Record<string, unknown> = { decided_by: input.userId, decided_at: now };
  if (input.decision.action === 'dismiss') {
    update.status = 'dismissed';
  } else {
    update.status = 'saved';
    if (input.decision.share) {
      const current = await input.client.from(LESSONS).select('title, body').eq('id', input.lessonId).maybeSingle();
      if (current.error || !current.data) return false;
      const shared = anonymizeLesson(current.data as { title: string; body: string }, {
        artistName: input.release.artistName,
        releaseTitle: input.release.title,
      });
      update.share_status = 'pending';
      update.shared_title = shared.title || 'A lesson from a release';
      update.shared_body = shared.body;
    }
  }
  const { data, error } = await input.client
    .from(LESSONS)
    .update(update)
    .eq('id', input.lessonId)
    .eq('status', 'suggested')
    .select('id');
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

/** The team's saved lessons, newest first, for the chat's instructions. Never throws. */
export async function loadTeamLessons(
  client: SupabaseClient,
  ownerIds: readonly string[]
): Promise<Array<{ title: string; body: string; area: PlaybookArea }>> {
  if (ownerIds.length === 0) return [];
  const { data, error } = await client
    .from(LESSONS)
    .select('title, body, area')
    .in('owner_user_id', [...ownerIds])
    .eq('status', 'saved')
    .order('created_at', { ascending: false })
    .limit(MAX_TEAM_LESSONS_IN_PROMPT);
  if (error) return [];
  return ((data as Array<{ title: string; body: string; area: string }>) ?? []).flatMap((row) =>
    isPlaybookArea(row.area) ? [{ title: row.title, body: row.body, area: row.area }] : []
  );
}

// ---------- admin ----------

export type AdminSharedLesson = {
  id: string;
  area: PlaybookArea;
  title: string;
  body: string;
  createdAt: string;
};

/** Shared lessons waiting for a look. Empty, not an error, before the migration is applied. */
export async function loadSharedLessons(client: SupabaseClient): Promise<AdminSharedLesson[]> {
  const { data, error } = await client
    .from(LESSONS)
    .select('id, area, shared_title, shared_body, created_at')
    .eq('share_status', 'pending' satisfies LessonShareStatus)
    .order('created_at', { ascending: true })
    .limit(200);
  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return ((data as Array<Record<string, unknown>>) ?? []).flatMap((row) =>
    isPlaybookArea(row.area)
      ? [
          {
            id: String(row.id),
            area: row.area,
            title: String(row.shared_title ?? ''),
            body: String(row.shared_body ?? ''),
            createdAt: String(row.created_at),
          },
        ]
      : []
  );
}

/**
 * Turns a shared lesson into a DRAFT card (never live: a publisher still reads
 * and publishes it) or dismisses it. Returns the new card id on add, true on
 * dismiss, and null when someone else already reviewed it.
 */
export async function reviewSharedLesson(
  client: SupabaseClient,
  userId: string,
  id: string,
  action: 'add' | 'dismiss'
): Promise<{ cardId: string | null } | null> {
  const read = await client
    .from(LESSONS)
    .select('id, area, shared_title, shared_body, share_status')
    .eq('id', id)
    .maybeSingle();
  if (read.error) throw new Error(read.error.message);
  const row = read.data as Record<string, unknown> | null;
  if (!row || row.share_status !== 'pending' || !isPlaybookArea(row.area)) return null;

  // Claim it first, so two admins cannot both make a card.
  const claim = await client
    .from(LESSONS)
    .update({
      share_status: action === 'add' ? 'added' : 'dismissed',
      reviewed_by: userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('share_status', 'pending')
    .select('id');
  if (claim.error) throw new Error(claim.error.message);
  if ((claim.data ?? []).length === 0) return null;
  if (action === 'dismiss') return { cardId: null };

  const title = String(row.shared_title ?? '').slice(0, 80).trim() || 'A lesson from a release';
  const cardId = await createPlaybookCard(client, userId, {
    area: row.area,
    title: title.length >= 3 ? title : 'A lesson from a release',
    whenText: '',
    whatWeDo: String(row.shared_body ?? ''),
    why: '',
    inNigeria: '',
    mistakes: '',
    sourceNote: `Shared lesson from a team (${PLAYBOOK_AREA_LABELS[row.area]}), names and numbers removed. Check it before publishing.`,
    keywords: [],
  });
  await client.from(LESSONS).update({ shared_card_id: cardId }).eq('id', id);
  return { cardId };
}
