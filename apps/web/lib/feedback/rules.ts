/**
 * Feedback links (#1460): the rules, with no I/O, so tests hold them.
 *
 * An artist's team shares unreleased songs privately. Listeners need no
 * account. The point is honest feedback, so a listener can say something in
 * one tap while the song plays (three reactions pinned to the second), pick
 * tags, record a short voice note or type, and answer one question. What the
 * listener sees depends on who the link is for (an A&R or producer, a DJ, a
 * fan). See docs/notes/2026-11-29-feedback-links.md.
 */

export type FeedbackAudience = 'ar' | 'dj' | 'fan';
export type FeedbackAccess = 'team' | 'invite' | 'link';
export type FeedbackReactionKind = 'fire' | 'lost' | 'again';

export const FEEDBACK_AUDIENCES: readonly FeedbackAudience[] = ['ar', 'dj', 'fan'];
export const FEEDBACK_ACCESS_LEVELS: readonly FeedbackAccess[] = ['team', 'invite', 'link'];
export const FEEDBACK_REACTIONS: readonly FeedbackReactionKind[] = ['fire', 'lost', 'again'];

export const AUDIENCE_LABEL: Record<FeedbackAudience, string> = {
  ar: 'A&R or producer',
  dj: 'DJ',
  fan: 'Fans',
};

export const ACCESS_COPY: Record<FeedbackAccess, { title: string; line: string }> = {
  team: { title: 'Only your team', line: 'Nobody outside can open it' },
  invite: { title: 'People you invite', line: 'Each person gets their own link' },
  link: { title: 'Anyone with the link', line: 'Good for a group chat' },
};

export const REACTION_COPY: Record<FeedbackReactionKind, { emoji: string; label: string }> = {
  fire: { emoji: '🔥', label: 'This part' },
  lost: { emoji: '😴', label: 'Lost me' },
  again: { emoji: '🔁', label: 'Again' },
};

/** The one question, per audience. A DJ is asked about a set, not taste. */
export const QUESTION_COPY: Record<FeedbackAudience, { question: string; yes: string; no: string }> = {
  ar: { question: 'Would you play this again?', yes: 'Yes', no: 'No' },
  dj: { question: 'Would you play this in a set?', yes: 'Yes', no: 'Not yet' },
  fan: { question: 'Would you play this again?', yes: 'Yes', no: 'No' },
};

/** The tags a listener can tap. Studio words for pros, set words for DJs,
 *  feelings for fans. The ids are what is stored. */
export const CHIPS: Record<FeedbackAudience, ReadonlyArray<{ id: string; label: string }>> = {
  ar: [
    { id: 'hook', label: 'Hook' },
    { id: 'vocals', label: 'Vocals' },
    { id: 'beat', label: 'Beat' },
    { id: 'mix', label: 'Mix' },
    { id: 'lyrics', label: 'Lyrics' },
    { id: 'too_long', label: 'Too long' },
    { id: 'slow_start', label: 'Slow start' },
  ],
  dj: [
    { id: 'longer_intro', label: 'Longer intro' },
    { id: 'cleaner_outro', label: 'Cleaner outro' },
    { id: 'more_energy', label: 'More energy' },
    { id: 'clean_version', label: 'Clean version' },
    { id: 'louder', label: 'Louder' },
  ],
  fan: [
    { id: 'dance', label: 'Want to dance' },
    { id: 'repeat', label: 'On repeat' },
    { id: 'chill', label: 'Chill' },
    { id: 'hits_hard', label: 'Hits hard' },
    { id: 'not_for_me', label: 'Not for me' },
  ],
};

/** Every chip id across audiences, with its label, for the artist's report. */
export const CHIP_LABEL: Record<string, string> = Object.fromEntries(
  FEEDBACK_AUDIENCES.flatMap((audience) => CHIPS[audience].map((chip) => [chip.id, chip.label]))
);

export function isAudience(value: unknown): value is FeedbackAudience {
  return typeof value === 'string' && (FEEDBACK_AUDIENCES as readonly string[]).includes(value);
}
export function isAccess(value: unknown): value is FeedbackAccess {
  return typeof value === 'string' && (FEEDBACK_ACCESS_LEVELS as readonly string[]).includes(value);
}
export function isReactionKind(value: unknown): value is FeedbackReactionKind {
  return typeof value === 'string' && (FEEDBACK_REACTIONS as readonly string[]).includes(value);
}

// ── Limits ───────────────────────────────────────────────────────────────────

const MIB = 1024 * 1024;
/** What may be stored and streamed. The browser converts WAV and FLAC to MP3
 *  first, so this only has to fit a compressed song. Under Supabase's 50 MB. */
export const MAX_FEEDBACK_AUDIO_BYTES = 40 * MIB;
/** What the browser will take in before converting it. */
export const MAX_FEEDBACK_SOURCE_BYTES = 300 * MIB;
export const MAX_FEEDBACK_COVER_BYTES = 5 * MIB;
export const MAX_FEEDBACK_VOICE_SECONDS = 30;
export const MAX_FEEDBACK_VOICE_BYTES = 2 * MIB;
export const MAX_FEEDBACK_COMMENT = 1000;
export const MAX_FEEDBACK_TRACKS = 30;
/** Generous ceilings that only stop a script, never a person. */
export const MAX_REACTIONS_PER_LISTENER_TRACK = 300;
export const MAX_PLAYS_PER_LISTENER_TRACK = 100;
export const MAX_VOICE_NOTES_PER_LISTENER_TRACK = 10;

/** Already compressed: stored as they are. */
export const COMPRESSED_AUDIO_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/m4a'];
/** Converted to MP3 in the browser before upload. */
export const LOSSLESS_AUDIO_TYPES = ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave', 'audio/flac', 'audio/x-flac'];
export const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const EXTENSION_TYPE: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  flac: 'audio/flac',
};

/** A file's audio type, falling back to its extension (some phones send none). */
export function audioTypeOf(file: { name: string; type: string }): string {
  const type = (file.type || '').toLowerCase();
  if (type) return type;
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  return EXTENSION_TYPE[ext] || '';
}

export function needsCompression(type: string): boolean {
  return LOSSLESS_AUDIO_TYPES.includes(type.toLowerCase());
}

export type Check = { ok: true } | { ok: false; error: string };

/** The file a person picked, before any converting. */
export function validateSourceAudio(file: { name: string; type: string; size: number }): Check {
  const type = audioTypeOf(file);
  if (!COMPRESSED_AUDIO_TYPES.includes(type) && !LOSSLESS_AUDIO_TYPES.includes(type)) {
    return { ok: false, error: 'Use an MP3, M4A, WAV or FLAC file.' };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) return { ok: false, error: 'That file is empty.' };
  const cap = needsCompression(type) ? MAX_FEEDBACK_SOURCE_BYTES : MAX_FEEDBACK_AUDIO_BYTES;
  if (file.size > cap) {
    return { ok: false, error: `That file is too big. Keep it under ${Math.round(cap / MIB)} MB.` };
  }
  return { ok: true };
}

/** The file that is actually stored and streamed: always a compressed one. */
export function validateStoredAudio(file: { type: string; size: number }): Check {
  if (!COMPRESSED_AUDIO_TYPES.includes((file.type || '').toLowerCase())) {
    return { ok: false, error: 'Only compressed audio is stored.' };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) return { ok: false, error: 'That file is empty.' };
  if (file.size > MAX_FEEDBACK_AUDIO_BYTES) return { ok: false, error: 'That file is too big. Keep it under 40 MB.' };
  return { ok: true };
}

export function validateCover(file: { type: string; size: number }): Check {
  if (!COVER_TYPES.includes((file.type || '').toLowerCase())) return { ok: false, error: 'Use a JPG, PNG or WebP image.' };
  if (!Number.isFinite(file.size) || file.size <= 0) return { ok: false, error: 'That image is empty.' };
  if (file.size > MAX_FEEDBACK_COVER_BYTES) return { ok: false, error: 'That image is too big. Keep it under 5 MB.' };
  return { ok: true };
}

// ── Field parsers (shared by the routes) ─────────────────────────────────────

export function parseTitle(value: unknown, max = 160): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  return clean.slice(0, max);
}

/** A song title from a file name: no extension, no underscores. */
export function titleFromFileName(name: string): string {
  const base = name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (base || 'Untitled').slice(0, 160);
}

/** undefined = not sent (leave alone), null = clear, number = set. */
export function parseOptionalInt(value: unknown, min: number, max: number): number | null | undefined | 'invalid' {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(n)) return 'invalid';
  const rounded = Math.round(n);
  if (rounded < min || rounded > max) return 'invalid';
  return rounded;
}

/** "1:05" or "65" to seconds. */
export function parseClock(value: unknown): number | null | undefined | 'invalid' {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value === 'number') return parseOptionalInt(value, 0, 3600);
  const text = String(value).trim();
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(text);
  if (match) return Number(match[1]) * 60 + Number(match[2]);
  return parseOptionalInt(text, 0, 3600);
}

export function formatClock(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function parseMusicKey(value: unknown): string | null | undefined | 'invalid' {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'string') return 'invalid';
  const clean = value.replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  return clean.length > 16 ? 'invalid' : clean;
}

/** Only the chips this audience is shown, once each, in their order. */
export function sanitizeChips(audience: FeedbackAudience, value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const wanted = new Set(value.filter((v): v is string => typeof v === 'string'));
  return CHIPS[audience].map((chip) => chip.id).filter((id) => wanted.has(id));
}

export function parseComment(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.trim();
  if (!clean) return null;
  return clean.slice(0, MAX_FEEDBACK_COMMENT);
}

// ── Who can open a link ──────────────────────────────────────────────────────

/**
 * Whether a link still plays. A personal link needs the project open to
 * invites (or to anyone); the group link needs it open to anyone. A project
 * set to "only your team", deleted, or a revoked invite closes it. A closed
 * link says "not available" and never says why, so it reveals nothing.
 */
export function isLinkOpen(input: {
  kind: 'person' | 'group';
  access: FeedbackAccess;
  projectDeleted: boolean;
  inviteRevoked?: boolean;
}): boolean {
  if (input.projectDeleted) return false;
  if (input.kind === 'group') return input.access === 'link';
  if (input.inviteRevoked) return false;
  return input.access === 'invite' || input.access === 'link';
}

/** A person link carries the person's name; the group link is anonymous. */
export function isAnonymousLink(kind: 'person' | 'group'): boolean {
  return kind === 'group';
}

// ── The artist's report ──────────────────────────────────────────────────────

export type PlayRow = { listenerKey: string; furthestSeconds: number; finished: boolean };
export type ReactionRow = { listenerKey: string; kind: FeedbackReactionKind; atSeconds: number };
export type ResponseRow = { listenerKey: string; wouldReplay: boolean | null; chips: string[] };

export type TrackReport = {
  listened: number;
  finished: number;
  answered: number;
  wouldReplay: number;
  playedTwice: number;
  /** Share of plays still going at each step, 0..1, `steps` points. */
  retention: number[];
  /** Reactions per step and kind, for the pins on the line. */
  reactionsByStep: Array<Record<FeedbackReactionKind, number>>;
  reactionTotals: Record<FeedbackReactionKind, number>;
  /** The second most people who stopped early stopped at, or null. */
  dropOffSeconds: number | null;
  /** The second with the most fire, or null. */
  peakSeconds: number | null;
  chips: Array<{ id: string; count: number }>;
};

/**
 * Everything the report shows, from raw rows. `duration` is the current
 * version's length; without it the line cannot be drawn and comes back empty.
 * People, never rows: someone who played it five times is one listener.
 */
export function computeTrackReport(input: {
  plays: PlayRow[];
  reactions: ReactionRow[];
  responses: ResponseRow[];
  durationSeconds: number | null;
  steps?: number;
}): TrackReport {
  const steps = Math.max(2, input.steps ?? 24);
  const duration = input.durationSeconds && input.durationSeconds > 0 ? input.durationSeconds : null;

  const playsByListener = new Map<string, PlayRow[]>();
  for (const play of input.plays) {
    const list = playsByListener.get(play.listenerKey) ?? [];
    list.push(play);
    playsByListener.set(play.listenerKey, list);
  }
  const listened = playsByListener.size;
  let finished = 0;
  let playedTwice = 0;
  for (const list of playsByListener.values()) {
    if (list.some((play) => play.finished)) finished += 1;
    if (list.length >= 2) playedTwice += 1;
  }

  const answered = input.responses.filter((r) => r.wouldReplay !== null).length;
  const wouldReplay = input.responses.filter((r) => r.wouldReplay === true).length;

  const retention: number[] = [];
  const reactionsByStep: Array<Record<FeedbackReactionKind, number>> = [];
  const reactionTotals: Record<FeedbackReactionKind, number> = { fire: 0, lost: 0, again: 0 };
  for (const reaction of input.reactions) reactionTotals[reaction.kind] += 1;

  if (duration) {
    // Each listener's furthest point, so one person replaying does not tilt the line.
    const furthest = [...playsByListener.values()].map((list) => {
      if (list.some((play) => play.finished)) return duration;
      return Math.max(...list.map((play) => play.furthestSeconds));
    });
    for (let i = 0; i < steps; i += 1) {
      const at = (duration * i) / (steps - 1);
      const still = furthest.length === 0 ? 0 : furthest.filter((f) => f >= at - 0.5).length / furthest.length;
      retention.push(Math.round(still * 1000) / 1000);
      reactionsByStep.push({ fire: 0, lost: 0, again: 0 });
    }
    for (const reaction of input.reactions) {
      const step = Math.min(steps - 1, Math.max(0, Math.round((reaction.atSeconds / duration) * (steps - 1))));
      reactionsByStep[step][reaction.kind] += 1;
    }
  }

  const stops = [...playsByListener.values()]
    .filter((list) => !list.some((play) => play.finished))
    .map((list) => Math.max(...list.map((play) => play.furthestSeconds)))
    .filter((seconds) => seconds > 0);
  const dropOffSeconds = mostCommonWindow(stops, 10);
  const peakSeconds = mostCommonWindow(
    input.reactions.filter((r) => r.kind === 'fire').map((r) => r.atSeconds),
    5
  );

  const chipCounts = new Map<string, number>();
  for (const response of input.responses) {
    for (const chip of response.chips) chipCounts.set(chip, (chipCounts.get(chip) ?? 0) + 1);
  }
  const chips = [...chipCounts.entries()]
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));

  return {
    listened,
    finished,
    answered,
    wouldReplay,
    playedTwice,
    retention,
    reactionsByStep,
    reactionTotals,
    dropOffSeconds,
    peakSeconds,
    chips,
  };
}

/**
 * The start of the `width`-second window that holds the most values, or null
 * with fewer than two values in it (one person is not a pattern).
 */
export function mostCommonWindow(values: number[], width: number): number | null {
  if (values.length < 2) return null;
  const sorted = [...values].sort((a, b) => a - b);
  let best = 0;
  let bestStart = sorted[0];
  let left = 0;
  for (let right = 0; right < sorted.length; right += 1) {
    while (sorted[right] - sorted[left] > width) left += 1;
    const count = right - left + 1;
    if (count > best) {
      best = count;
      bestStart = sorted[left];
    }
  }
  return best >= 2 ? bestStart : null;
}

/** "You're one of the first 27": the count to show a fan, never below 1. */
export function earlyListenerNumber(distinctListenersBefore: number, alreadyCounted: boolean): number {
  const before = Math.max(0, Math.floor(distinctListenersBefore));
  return alreadyCounted ? Math.max(1, before) : before + 1;
}

/** The AI's summary is worth redoing once this many new things came in. */
export function summaryIsStale(basisAtSummary: number | null, basisNow: number): boolean {
  if (basisNow === 0) return false;
  if (basisAtSummary === null) return true;
  return basisNow - basisAtSummary >= 1;
}
