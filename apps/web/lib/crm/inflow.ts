// The waitlist and the feedback form, into the CRM (#1485, mock
// crm-founder-view screen 3). Pure, no IO.
//
// The server reads new rows after a cursor when the CRM opens. Each waitlist
// person becomes a New lead (or a note on the person already here). Each
// feedback answer becomes a note; someone who ticked "a call" also gets a
// follow-up for the founder.

import { FEEDBACK_FEEL_LABEL, FEEDBACK_HELP_LABEL, type FeedbackFeel, type FeedbackHelp } from '@/lib/feedback-form';
import { normalizeEmail, normalizePhone } from '@/lib/person-identity';
import type { LeadType } from './stages';

export type WaitlistEntry = {
  id: number;
  email: string;
  name: string | null;
  phone: string | null;
  role: string | null;
  source: string | null;
  createdAt: string;
};

const WAITLIST_ROLE: Record<string, { label: string; type: LeadType }> = {
  independent_artist: { label: 'Independent artist', type: 'artist' },
  artist_manager: { label: 'Artist manager', type: 'manager' },
  label_manager_executive: { label: 'Label manager or executive', type: 'label' },
  a_and_r: { label: 'A&R', type: 'label' },
  music_producer: { label: 'Music producer', type: 'other' },
  curator: { label: 'Curator', type: 'other' },
};

export function waitlistLeadType(role: string | null): LeadType | null {
  return role && WAITLIST_ROLE[role] ? WAITLIST_ROLE[role].type : null;
}

export function waitlistNote(entry: WaitlistEntry, formatDay: (iso: string) => string): string {
  const role = entry.role && WAITLIST_ROLE[entry.role] ? ` ${WAITLIST_ROLE[entry.role].label}.` : '';
  const via = entry.source ? ` Came via ${entry.source.slice(0, 60)}.` : '';
  return `Joined the waitlist on ${formatDay(entry.createdAt)}.${role}${via}`;
}

/** A name to file them under: theirs, or the part of the email before the @. */
export function waitlistName(entry: Pick<WaitlistEntry, 'name' | 'email'>): string {
  const name = (entry.name || '').replace(/\s+/g, ' ').trim();
  return (name || entry.email.split('@')[0] || 'Someone').slice(0, 160);
}

export type FeedbackEntry = {
  id: string;
  userId: string | null;
  accountEmail: string | null;
  feel: FeedbackFeel;
  mainUse: string;
  bestFor: string;
  better: string;
  help: FeedbackHelp[];
  contact: string;
  name: string;
  createdAt: string;
};

/** How to find or file the sender: their account email, else what they typed. Null when nobody can be reached. */
export function feedbackIdentity(entry: FeedbackEntry): { email: string | null; phone: string | null; name: string } | null {
  const typedEmail = normalizeEmail(entry.contact);
  const email = normalizeEmail(entry.accountEmail) || (typedEmail && typedEmail.includes('@') ? typedEmail : null);
  const phone = email ? null : normalizePhone(entry.contact);
  if (!email && !phone) return null;
  const name = entry.name.replace(/\s+/g, ' ').trim() || (email ? email.split('@')[0] : '') || 'Someone';
  return { email, phone, name: name.slice(0, 160) };
}

export function feedbackNote(entry: FeedbackEntry): string {
  const parts = [`On the feedback form: “${FEEDBACK_FEEL_LABEL[entry.feel]}” if they could no longer use Urganize.`];
  if (entry.mainUse.trim()) parts.push(`Main use: ${entry.mainUse.trim()}`);
  if (entry.bestFor.trim()) parts.push(`Best for: ${entry.bestFor.trim()}`);
  if (entry.better.trim()) parts.push(`Could be better: ${entry.better.trim()}`);
  if (entry.help.length) parts.push(`Happy to help: ${entry.help.map((kind) => FEEDBACK_HELP_LABEL[kind].toLowerCase()).join('; ')}.`);
  return parts.join('\n').slice(0, 20000);
}

export function wantsCall(entry: Pick<FeedbackEntry, 'help'>): boolean {
  return entry.help.includes('call');
}

/** How old an answer may be and still make a call follow-up. Older ones only become notes. */
export const CALL_FOLLOWUP_DAYS = 7;

/**
 * A call follow-up only for a recent answer, so the first run over the
 * backlog does not fill Today with requests from months ago (#1485).
 */
export function wantsCallFollowup(entry: Pick<FeedbackEntry, 'help' | 'createdAt'>, now: Date): boolean {
  if (!wantsCall(entry)) return false;
  const at = Date.parse(entry.createdAt);
  return Number.isFinite(at) && now.getTime() - at <= CALL_FOLLOWUP_DAYS * 86_400_000;
}
