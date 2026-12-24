// The desktop Pitch tab's summary card (#1215, part of #1175; approved mock
// docs/mocks/pitch-desktop). Pure: what the dark card on the right adds up as
// curators are ticked, and whether the team holds enough credits to send.
//
// The rule matches CreditPitchPicker's send path: a balance we could not read
// is never called short (the send route answers "insufficient" and the top-up
// sheet opens from there), and free picks are always enough.

import { CREDIT_PITCH_REPLY_DAYS, curatorCount, normalizeCreditPrice, pitchCount, selectionTotal } from './pitch-credits';
import { curatorGroupKey } from './pitch-groups';

export type PickedPlaylist = { id: string; curatorName: string; curatorKey?: string; creditPrice?: unknown };
/** One curator on the card, with how many of their playlists are picked (#1736). */
export type SummaryLine = { id: string; name: string; pitches: number; credits: number };

export type PitchSummary = {
  /** Pitches: one per picked playlist, not one per person. */
  count: number;
  /** One line per curator, so `lines.length` is how many people get a pitch. */
  lines: SummaryLine[];
  total: number;
  /** What the team holds, or null when it could not be read. */
  balance: number | null;
  /** Credits missing for this selection; 0 when enough or unknown. */
  short: number;
  /** null when the balance is unknown and something costs credits. */
  enough: boolean | null;
  /** Something is picked. Being short still sends, through the top-up sheet. */
  canSend: boolean;
};

const readBalance = (value: number | null): number | null =>
  value === null || !Number.isFinite(value) ? null : Math.max(0, Math.floor(value));

export function pitchSummary(picked: readonly PickedPlaylist[], rawBalance: number | null): PitchSummary {
  const byCurator = new Map<string, SummaryLine>();
  for (const entry of picked) {
    const id = curatorGroupKey(entry);
    const line = byCurator.get(id) ?? { id, name: entry.curatorName, pitches: 0, credits: 0 };
    line.pitches += 1;
    line.credits += normalizeCreditPrice(entry.creditPrice);
    byCurator.set(id, line);
  }
  const lines = [...byCurator.values()];
  const total = selectionTotal(lines.map((line) => line.credits));
  const balance = readBalance(rawBalance);
  const short = balance !== null && total > balance ? total - balance : 0;
  const enough = total === 0 ? true : balance === null ? null : short === 0;
  return { count: picked.length, lines, total, balance, short, enough, canSend: picked.length > 0 };
}

const n = (value: number): string => Math.trunc(value).toLocaleString('en');

/** "3 pitches to 2 curators": three playlists of one person are one curator. */
export const pitchesPicked = (count: number, curators: number): string =>
  count === 0 ? 'No curators picked' : `${pitchCount(count)} to ${curatorCount(curators)}`;

/** The dark card's line for one curator: their name, and how many when more than one. */
export const summaryLineName = (line: SummaryLine): string =>
  line.pitches > 1 ? `${line.name} · ${line.pitches}` : line.name;

export const creditsAmount = (credits: number): string =>
  credits <= 0 ? 'Free' : `${n(credits)} ${credits === 1 ? 'credit' : 'credits'}`;

export const shortLine = (short: number): string => `You need ${n(short)} more ${short === 1 ? 'credit' : 'credits'}.`;

export const PICK_PROMISE = `No reply in ${CREDIT_PITCH_REPLY_DAYS} days and the credits come back to you.`;
export const NOTHING_PICKED_LINE = 'Tick curators on the left to see what it costs.';
export const FREE_PICKS_LINE = 'Free curators cost nothing. Their replies land in Sent.';

/**
 * The line under the pitch summary. The 7-day promise belongs to paid picks
 * only; with nothing picked there is nothing to promise yet (#1524).
 */
export function pickPromise(count: number, total: number): string | null {
  if (total > 0) return PICK_PROMISE;
  return count > 0 ? FREE_PICKS_LINE : null;
}

/** "Sent 3 Nov", in Lagos time. */
export function sentDayLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' }).format(date);
  return `Sent ${day}`;
}
