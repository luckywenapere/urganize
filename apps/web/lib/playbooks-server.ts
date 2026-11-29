import type { SupabaseClient } from '@supabase/supabase-js';
import {
  FEEDBACK_REASONS,
  isPlaybookArea,
  type CardInput,
  type FeedbackInput,
  type FeedbackReason,
  type PlaybookArea,
  type PlaybookCard,
  type PlaybookStatus,
} from './playbooks';

/**
 * The database side of UrgAns playbooks (#1448). Rules live in ./playbooks.ts.
 * Both tables have RLS on and no policies, so every read and write here runs
 * on the service-role client a route already authorised.
 */

const CARDS = 'playbook_cards';
const FEEDBACK = 'playbook_feedback';

const CARD_COLUMNS =
  'id, area, title, when_text, what_we_do, why, in_nigeria, mistakes, source_note, keywords, status, updated_at, published_at';

type CardRow = {
  id: string;
  area: string;
  title: string;
  when_text: string | null;
  what_we_do: string | null;
  why: string | null;
  in_nigeria: string | null;
  mistakes: string | null;
  source_note: string | null;
  keywords: string[] | null;
  status: string;
  updated_at: string;
  published_at: string | null;
};

const STATUSES: readonly PlaybookStatus[] = ['draft', 'live', 'archived'];

export function rowToCard(row: CardRow): PlaybookCard | null {
  if (!isPlaybookArea(row.area)) return null;
  const status = STATUSES.find((value) => value === row.status);
  if (!status) return null;
  return {
    id: row.id,
    area: row.area,
    title: row.title,
    whenText: row.when_text ?? '',
    whatWeDo: row.what_we_do ?? '',
    why: row.why ?? '',
    inNigeria: row.in_nigeria ?? '',
    mistakes: row.mistakes ?? '',
    sourceNote: row.source_note ?? '',
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
    status,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
  };
}

const toRows = (rows: unknown): PlaybookCard[] =>
  ((rows as CardRow[] | null) ?? []).map(rowToCard).filter((card): card is PlaybookCard => card !== null);

const cardToColumns = (input: CardInput) => ({
  area: input.area,
  title: input.title,
  when_text: input.whenText,
  what_we_do: input.whatWeDo,
  why: input.why,
  in_nigeria: input.inNigeria,
  mistakes: input.mistakes,
  source_note: input.sourceNote,
  keywords: input.keywords,
});

// ---------- read by UrgAns ----------

/** Live cards, cached for a minute per server instance so a chat turn costs no extra read most of the time. */
const LIVE_TTL_MS = 60 * 1000;
let liveCache: { at: number; cards: PlaybookCard[] } | null = null;

export function clearLivePlaybookCache() {
  liveCache = null;
}

export async function loadLivePlaybookCards(client: SupabaseClient, now = Date.now()): Promise<PlaybookCard[]> {
  if (liveCache && now - liveCache.at < LIVE_TTL_MS) return liveCache.cards;
  const { data, error } = await client.from(CARDS).select(CARD_COLUMNS).eq('status', 'live').limit(500);
  if (error) throw new Error(error.message);
  const cards = toRows(data);
  liveCache = { at: now, cards };
  return cards;
}

/** One card, for the "tap a card to read it" sheet. Only live cards are shown to users. */
export async function loadLivePlaybookCard(client: SupabaseClient, id: string): Promise<PlaybookCard | null> {
  const { data, error } = await client.from(CARDS).select(CARD_COLUMNS).eq('id', id).eq('status', 'live').maybeSingle();
  if (error) throw new Error(error.message);
  return data ? rowToCard(data as CardRow) : null;
}

// ---------- feedback ----------

export async function recordPlaybookFeedback(
  client: SupabaseClient,
  userId: string,
  input: FeedbackInput
): Promise<void> {
  const row =
    input.kind === 'up'
      ? { card_ids: input.cardIds, user_id: userId, kind: 'up', status: 'none' }
      : {
          card_ids: input.cardIds,
          user_id: userId,
          kind: 'down',
          status: 'open',
          reason: input.reason,
          note: input.note ?? null,
          question: input.question ?? null,
          answer: input.answer ?? null,
        };
  const { error } = await client.from(FEEDBACK).insert(row);
  if (error) throw new Error(error.message);
}

// ---------- admin ----------

export type AdminPlaybookFlag = {
  id: string;
  cards: { id: string; title: string; area: PlaybookArea | null }[];
  reason: FeedbackReason;
  note: string | null;
  question: string | null;
  answer: string | null;
  createdAt: string;
};

export type AdminPlaybookPayload = {
  ready: boolean;
  canPublish: boolean;
  cards: PlaybookCard[];
  flags: AdminPlaybookFlag[];
  /** Per card: answers in the last 30 days that got a thumbs up or down. */
  votes: Record<string, { up: number; down: number }>;
};

const isMissingTable = (message: string) => /relation .* does not exist|could not find the table/i.test(message);

export async function loadAdminPlaybooks(client: SupabaseClient, canPublish: boolean): Promise<AdminPlaybookPayload> {
  const cardsRead = await client.from(CARDS).select(CARD_COLUMNS).order('area').order('title').limit(1000);
  if (cardsRead.error) {
    if (isMissingTable(cardsRead.error.message)) return { ready: false, canPublish, cards: [], flags: [], votes: {} };
    throw new Error(cardsRead.error.message);
  }
  const cards = toRows(cardsRead.data);
  const byId = new Map(cards.map((card) => [card.id, card]));

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const [openRead, recentRead] = await Promise.all([
    client
      .from(FEEDBACK)
      .select('id, card_ids, reason, note, question, answer, created_at')
      .eq('status', 'open')
      .order('created_at', { ascending: true })
      .limit(200),
    client.from(FEEDBACK).select('card_ids, kind').gte('created_at', since).limit(5000),
  ]);
  if (openRead.error) throw new Error(openRead.error.message);
  if (recentRead.error) throw new Error(recentRead.error.message);

  const flags: AdminPlaybookFlag[] = ((openRead.data as Array<Record<string, unknown>>) ?? []).map((row) => ({
    id: String(row.id),
    cards: ((row.card_ids as string[]) ?? []).map((id) => {
      const card = byId.get(id);
      return { id, title: card?.title ?? 'A removed card', area: card?.area ?? null };
    }),
    reason: FEEDBACK_REASONS.find((value) => value === row.reason) ?? 'other',
    note: (row.note as string | null) ?? null,
    question: (row.question as string | null) ?? null,
    answer: (row.answer as string | null) ?? null,
    createdAt: String(row.created_at),
  }));

  const votes: AdminPlaybookPayload['votes'] = {};
  for (const row of (recentRead.data as Array<{ card_ids: string[]; kind: string }>) ?? []) {
    for (const id of row.card_ids ?? []) {
      const tally = (votes[id] ??= { up: 0, down: 0 });
      if (row.kind === 'up') tally.up += 1;
      else tally.down += 1;
    }
  }

  return { ready: true, canPublish, cards, flags, votes };
}

export async function createPlaybookCard(client: SupabaseClient, userId: string, input: CardInput): Promise<string> {
  const { data, error } = await client
    .from(CARDS)
    .insert({ ...cardToColumns(input), status: 'draft', created_by: userId, updated_by: userId })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return String((data as { id: string }).id);
}

/**
 * Saves the text of a card. A live card stays live only when the saver may
 * publish: anyone else's edit turns it back into a draft, so nothing reaches
 * answers without a publisher's yes. Returns false when the card is gone.
 */
export async function updatePlaybookCard(
  client: SupabaseClient,
  userId: string,
  id: string,
  input: CardInput,
  canPublish: boolean
): Promise<boolean> {
  const update: Record<string, unknown> = { ...cardToColumns(input), updated_by: userId };
  if (!canPublish) update.status = 'draft';
  const { data, error } = await client.from(CARDS).update(update).eq('id', id).neq('status', 'archived').select('id');
  if (error) throw new Error(error.message);
  clearLivePlaybookCache();
  return (data ?? []).length > 0;
}

/** Moves a card between draft, live and archived. Only a publisher calls this with 'live'. */
export async function setPlaybookCardStatus(
  client: SupabaseClient,
  userId: string,
  id: string,
  status: PlaybookStatus
): Promise<boolean> {
  const update: Record<string, unknown> = { status, updated_by: userId };
  if (status === 'live') {
    update.published_by = userId;
    update.published_at = new Date().toISOString();
  }
  const { data, error } = await client.from(CARDS).update(update).eq('id', id).neq('status', status).select('id');
  if (error) throw new Error(error.message);
  clearLivePlaybookCache();
  return (data ?? []).length > 0;
}

/** Closes a flag as fixed or dismissed. Zero rows means someone else closed it first. */
export async function resolvePlaybookFlag(
  client: SupabaseClient,
  userId: string,
  id: string,
  outcome: 'fixed' | 'dismissed'
): Promise<boolean> {
  const { data, error } = await client
    .from(FEEDBACK)
    .update({ status: outcome, resolved_by: userId, resolved_at: new Date().toISOString() })
    .eq('id', id)
    .eq('status', 'open')
    .select('id');
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

/** For the admin menu's red count. Null when it cannot be read, never 0. */
export async function countOpenPlaybookFlags(client: SupabaseClient): Promise<number | null> {
  const { count, error } = await client.from(FEEDBACK).select('id', { count: 'exact', head: true }).eq('status', 'open');
  return error ? null : (count ?? 0);
}
