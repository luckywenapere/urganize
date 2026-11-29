/**
 * UrgAns playbooks (2026-11-29, #1448): Urganize's own know-how as short cards.
 *
 * Pure rules only (no IO), tested in playbooks.test.ts. The database side is
 * lib/playbooks-server.ts. Founder decisions on the issue:
 *  - the team drafts cards; only a publisher (PLAYBOOK_PUBLISHER_EMAILS) makes
 *    one live;
 *  - Promotion, Marketing, Music business and Negotiation go live first, the
 *    other four stay drafts until filled (status, not code, holds that);
 *  - every answer that used a card shows which ones;
 *  - a thumbs down sends the question, the answer and a note to the review list.
 *
 * Why keyword matching and not embeddings: the cards are few (tens), written by
 * us, and each carries the words people use. A plain match is predictable,
 * free, testable, and a missed match is fixed by adding a word to the card.
 */

export const PLAYBOOK_AREAS = [
  'promotion',
  'marketing',
  'music_business',
  'negotiation',
  'design',
  'operations',
  'community',
  'brand_strategy',
] as const;
export type PlaybookArea = (typeof PLAYBOOK_AREAS)[number];

export const PLAYBOOK_AREA_LABELS: Record<PlaybookArea, string> = {
  promotion: 'Promotion',
  marketing: 'Marketing',
  music_business: 'Music business',
  negotiation: 'Negotiation',
  design: 'Design',
  operations: 'Operations',
  community: 'Community',
  brand_strategy: 'Brand strategy',
};

/** The areas the founder chose to fill and publish first (29 Nov). */
export const LIVE_AREAS_AT_START: readonly PlaybookArea[] = ['promotion', 'marketing', 'music_business', 'negotiation'];

export const isPlaybookArea = (value: unknown): value is PlaybookArea =>
  typeof value === 'string' && (PLAYBOOK_AREAS as readonly string[]).includes(value);

export type PlaybookStatus = 'draft' | 'live' | 'archived';

export type PlaybookCard = {
  id: string;
  area: PlaybookArea;
  title: string;
  whenText: string;
  whatWeDo: string;
  why: string;
  inNigeria: string;
  mistakes: string;
  sourceNote: string;
  keywords: string[];
  status: PlaybookStatus;
  updatedAt: string;
  publishedAt: string | null;
};

/** What an answer carries about the cards it used. */
export type PlaybookSource = { id: string; title: string; area: PlaybookArea };

export const MAX_CARDS_PER_ANSWER = 3;
export const MAX_PART_LENGTH = 600;
export const MAX_SOURCE_NOTE_LENGTH = 300;
export const MAX_KEYWORDS = 16;
const MAX_KEYWORD_LENGTH = 40;

export const isPlaybooksEnabled = (): boolean => process.env.NEXT_PUBLIC_FEATURE_PLAYBOOKS === 'true';

/** The five written parts, in the order a card shows them. */
export const CARD_PARTS = [
  ['whenText', 'When'],
  ['whatWeDo', 'What we do'],
  ['why', 'Why'],
  ['inNigeria', 'In Nigeria'],
  ['mistakes', 'Mistakes'],
] as const satisfies ReadonlyArray<readonly [keyof PlaybookCard, string]>;

// ---------- matching ----------

const stem = (word: string): string =>
  word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;

const tokensOf = (text: string): Set<string> =>
  new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
      .map(stem)
  );

const compact = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * How well one card fits a question. A one-word keyword scores 1 when the word
 * (or its plural) is in the question, 2 when the word is also in the card's
 * title. A phrase or hyphenated keyword scores 2
 * when it appears with its spaces and hyphens ignored ("pre-save" matches
 * "pre save" and "presaves").
 */
function scoreCard(card: PlaybookCard, tokens: Set<string>, joined: string): number {
  const titleTokens = tokensOf(card.title);
  let score = 0;
  for (const keyword of card.keywords) {
    const words = keyword.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    if (words.length === 0) continue;
    if (words.length === 1) {
      const word = stem(words[0]);
      // A keyword that is also in the title is what the card is about.
      if (tokens.has(word)) score += titleTokens.has(word) ? 2 : 1;
    } else if (joined.includes(compact(keyword))) {
      score += 2;
    }
  }
  return score;
}

/** A card needs this much to be used, so one passing word ("show") is not enough. */
const MIN_SCORE = 2;

/**
 * The live cards that fit a question, best first, at most three. Ties keep the
 * order the cards came in. Draft and archived cards are never used.
 */
export function pickPlaybookCards(
  question: string,
  cards: readonly PlaybookCard[],
  options: { areas?: readonly PlaybookArea[]; max?: number } = {}
): PlaybookCard[] {
  const text = question.trim();
  if (!text) return [];
  const tokens = tokensOf(text);
  const joined = compact(text);
  const allowed = options.areas ? new Set(options.areas) : null;
  return cards
    .map((card, index) => ({ card, index, score: card.status === 'live' && (!allowed || allowed.has(card.area)) ? scoreCard(card, tokens, joined) : 0 }))
    .filter((entry) => entry.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, options.max ?? MAX_CARDS_PER_ANSWER)
    .map((entry) => entry.card);
}

// ---------- what the model reads ----------

/** The block added to UrgAns's instructions for one turn. Empty with no cards. */
export function playbookPromptBlock(cards: readonly PlaybookCard[]): string {
  if (cards.length === 0) return '';
  const body = cards
    .map((card) => {
      const parts = CARD_PARTS.filter(([key]) => String(card[key]).trim()).map(
        ([key, label]) => `${label}: ${String(card[key]).trim()}`
      );
      return [`### ${card.title} (${PLAYBOOK_AREA_LABELS[card.area]})`, ...parts].join('\n');
    })
    .join('\n\n');
  return [
    '## Urganize playbook',
    'These cards are Urganize’s own know-how, written from real releases and bookings. When the user’s question is about what a card covers, ground your answer in it: follow what it says, use its numbers and its Nigeria detail, and do not contradict it. Do not quote the card word for word, do not name it, and do not say "the playbook says"; the app shows the user which cards were used. If a card does not fit the question, ignore it and answer as you normally would.',
    body,
  ].join('\n\n');
}

export const toPlaybookSource = (card: PlaybookCard): PlaybookSource => ({
  id: card.id,
  title: card.title,
  area: card.area,
});

/** Sources read back from storage or the network: kept only if well formed. */
export function cleanPlaybookSources(raw: unknown): PlaybookSource[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: PlaybookSource[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const { id, title, area } = item as Record<string, unknown>;
    if (typeof id !== 'string' || !id || id.length > 64) continue;
    if (typeof title !== 'string' || !title || title.length > 80) continue;
    if (!isPlaybookArea(area)) continue;
    out.push({ id, title, area });
    if (out.length === MAX_CARDS_PER_ANSWER) break;
  }
  return out.length ? out : undefined;
}

// ---------- writing a card ----------

export type CardInput = Pick<
  PlaybookCard,
  'area' | 'title' | 'whenText' | 'whatWeDo' | 'why' | 'inNigeria' | 'mistakes' | 'sourceNote' | 'keywords'
>;

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/**
 * Checks a card from the admin editor. A draft may be half written; a card
 * going live needs "What we do" and at least one keyword, or UrgAns could never
 * find it or would have nothing to say.
 */
export function validateCardInput(raw: unknown, options: { forPublish?: boolean } = {}): Result<CardInput> {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (!isPlaybookArea(input.area)) return { ok: false, error: 'Pick an area.' };
  const title = str(input.title);
  if (title.length < 3 || title.length > 80) return { ok: false, error: 'The title needs 3 to 80 characters.' };

  const parts = {} as Record<(typeof CARD_PARTS)[number][0], string>;
  for (const [key, label] of CARD_PARTS) {
    const value = str(input[key]);
    if (value.length > MAX_PART_LENGTH) return { ok: false, error: `${label} is too long (${MAX_PART_LENGTH} characters at most).` };
    parts[key] = value;
  }
  const sourceNote = str(input.sourceNote);
  if (sourceNote.length > MAX_SOURCE_NOTE_LENGTH) return { ok: false, error: 'Where this comes from is too long.' };

  const keywords: string[] = [];
  for (const item of Array.isArray(input.keywords) ? input.keywords : []) {
    const word = str(item).toLowerCase();
    if (!word || word.length > MAX_KEYWORD_LENGTH || keywords.includes(word)) continue;
    keywords.push(word);
  }
  if (keywords.length > MAX_KEYWORDS) return { ok: false, error: `Use ${MAX_KEYWORDS} words at most.` };

  if (options.forPublish) {
    if (!parts.whatWeDo) return { ok: false, error: 'Write "What we do" before it goes live.' };
    if (keywords.length === 0) return { ok: false, error: 'Add at least one word people use, so the AI can find it.' };
  }

  return { ok: true, value: { area: input.area, title, ...parts, sourceNote, keywords } };
}

/** Who may make a card live: the emails in PLAYBOOK_PUBLISHER_EMAILS. None when unset. */
export function canPublishPlaybooks(email: string | null | undefined, publisherEmails: string | undefined): boolean {
  const me = (email ?? '').trim().toLowerCase();
  if (!me) return false;
  return String(publisherEmails ?? '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)
    .includes(me);
}

// ---------- feedback ----------

export const FEEDBACK_REASONS = ['wrong_for_nigeria', 'out_of_date', 'too_general', 'other'] as const;
export type FeedbackReason = (typeof FEEDBACK_REASONS)[number];
export const FEEDBACK_REASON_LABELS: Record<FeedbackReason, string> = {
  wrong_for_nigeria: 'Wrong for Nigeria',
  out_of_date: 'Out of date',
  too_general: 'Too general',
  other: 'Something else',
};

export type FeedbackInput =
  | { kind: 'up'; cardIds: string[] }
  | { kind: 'down'; cardIds: string[]; reason: FeedbackReason; note?: string; question?: string; answer?: string };

const cut = (value: unknown, max: number): string | undefined => {
  const text = str(value);
  return text ? text.slice(0, max) : undefined;
};

/**
 * Checks a thumbs up or down. A thumbs up keeps nothing but the card ids, so it
 * never carries the chat. A thumbs down keeps the question, the answer and the
 * note, because the person was told the team will see them.
 */
export function validateFeedbackInput(raw: unknown): Result<FeedbackInput> {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const ids: string[] = [];
  for (const item of Array.isArray(input.cardIds) ? input.cardIds : []) {
    if (typeof item === 'string' && item && item.length <= 64 && !ids.includes(item)) ids.push(item);
  }
  if (ids.length === 0 || ids.length > 5) return { ok: false, error: 'Say which answer this is about.' };

  if (input.kind === 'up') return { ok: true, value: { kind: 'up', cardIds: ids } };
  if (input.kind !== 'down') return { ok: false, error: 'Thumbs up or down?' };
  const reason = FEEDBACK_REASONS.find((value) => value === input.reason);
  if (!reason) return { ok: false, error: 'Pick what was off.' };

  const value: FeedbackInput = { kind: 'down', cardIds: ids, reason };
  const note = cut(input.note, 1000);
  const question = cut(input.question, 2000);
  const answer = cut(input.answer, 4000);
  if (note) value.note = note;
  if (question) value.question = question;
  if (answer) value.answer = answer;
  return { ok: true, value };
}
