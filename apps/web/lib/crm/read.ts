// The CRM box, first pass: rules only, no AI (#1485). Pure, no IO.
//
// One box takes a note, a pasted WhatsApp chat, a pasted email or a question.
// This file decides which it is, and pulls out what rules can read for sure:
// email addresses, phone numbers and @mentions. The AI pass (sort.ts) only
// runs after this, and code trusts these facts over anything the model says.

import { normalizeEmail, normalizePhone } from '@/lib/person-identity';
import { isWhatsAppExport, parseWhatsApp } from '@/lib/note-import/whatsapp';

export const CRM_INPUT_MAX = 20000;

export type CrmInputMode = 'note' | 'question' | 'chat' | 'email';

export type CrmReading = {
  mode: CrmInputMode;
  text: string;
  emails: string[];
  phones: string[];
  /** The words after each @, as written ("Tobi"), in order, without repeats. */
  mentions: string[];
  /** A newsletter or mailing, not a note about a person. Goes to To check. */
  newsletter: boolean;
  /** Messages in a pasted chat or email thread, for "from 3 messages". */
  messageCount: number;
};

const EMAIL_IN_TEXT = /[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[a-z]{2,}/gi;
// Digits with spaces, dashes, dots or brackets between them, optionally after a +.
const PHONE_IN_TEXT = /(?:\+|\b)\d[\d\s().-]{6,18}\d\b/g;
// An @ that starts a word (so an email address is not a mention).
const MENTION = /(^|[\s(])@([A-Za-z][A-Za-z'.-]{0,30})/g;

const QUESTION_START =
  /^(what|who|whom|whose|when|where|why|how|which|did|does|do|is|are|was|were|has|have|had|can|could|should|will|would|any|list|show me|tell me|find)\b/i;

const EMAIL_HEADER = /^(from|to|cc|subject|sent|date)\s*:/gim;
const QUOTED_REPLY = /^on .{4,80} wrote:\s*$/gim;

export function extractEmails(text: string): string[] {
  const out: string[] = [];
  for (const match of text.match(EMAIL_IN_TEXT) || []) {
    const email = normalizeEmail(match.replace(/[.]+$/, ''));
    if (email && !out.includes(email)) out.push(email);
  }
  return out;
}

export function extractPhones(text: string): string[] {
  const out: string[] = [];
  // Dates and times look like numbers; drop the obvious ones first.
  const cleaned = text.replace(/\b\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}\b/g, ' ').replace(/\b\d{1,2}:\d{2}\b/g, ' ');
  for (const match of cleaned.match(PHONE_IN_TEXT) || []) {
    const phone = normalizePhone(match);
    if (phone && !out.includes(phone)) out.push(phone);
  }
  return out;
}

export function extractMentions(text: string): string[] {
  const out: string[] = [];
  for (const match of text.matchAll(MENTION)) {
    const word = match[2].replace(/[.'-]+$/, '');
    if (word && !out.some((seen) => seen.toLowerCase() === word.toLowerCase())) out.push(word);
  }
  return out;
}

// Messages copied out of WhatsApp (not exported) start "[14:02, 01/12/2026] Name: "
// or "[1/12, 14:02] Name: ", and exports start "01/12/2026, 14:02 - Name: ".
const COPIED_MESSAGE = /^(\[[0-9/.,: apm]{4,30}\]|\d{1,2}[/.]\d{1,2}[/.]\d{2,4},? \d{1,2}:\d{2}[^-]{0,8} -)\s*[^:\n]{1,60}:\s/i;

function countCopiedMessages(text: string): number {
  return text.split('\n').filter((line) => COPIED_MESSAGE.test(line.trim())).length;
}

function looksLikeEmail(text: string): number {
  const headers = text.match(EMAIL_HEADER)?.length ?? 0;
  const replies = text.match(QUOTED_REPLY)?.length ?? 0;
  if (headers >= 2 || replies >= 1) return Math.max(1, replies + (headers >= 2 ? 1 : 0));
  return 0;
}

function looksLikeNewsletter(text: string): boolean {
  const lower = text.toLowerCase();
  const links = text.match(/https?:\/\//g)?.length ?? 0;
  const marker = /unsubscribe|view (this )?(email )?in (your )?browser|manage (your )?preferences|you are receiving this|this week in /.test(lower);
  return (marker && (links >= 2 || text.length > 1500)) || links >= 8;
}

function looksLikeQuestion(text: string, emails: string[], phones: string[]): boolean {
  if (emails.length || phones.length) return false;
  if (text.length > 300 || text.includes('\n')) return false;
  const trimmed = text.trim();
  return trimmed.endsWith('?') || QUESTION_START.test(trimmed);
}

export function readCrmInput(raw: string): CrmReading {
  const text = String(raw || '').replace(/\r\n?/g, '\n').trim().slice(0, CRM_INPUT_MAX);
  const emails = extractEmails(text);
  const phones = extractPhones(text);
  const mentions = extractMentions(text);
  const base = { text, emails, phones, mentions, newsletter: looksLikeNewsletter(text) };

  if (isWhatsAppExport(text)) {
    const chat = parseWhatsApp(text);
    return { ...base, mode: 'chat', messageCount: chat.messages.length };
  }
  const copied = countCopiedMessages(text);
  if (copied >= 2) return { ...base, mode: 'chat', messageCount: copied };
  const emailCount = looksLikeEmail(text);
  if (emailCount > 0) return { ...base, mode: 'email', messageCount: emailCount };
  if (!base.newsletter && looksLikeQuestion(text, emails, phones)) {
    return { ...base, mode: 'question', messageCount: 0, mentions: [] };
  }
  return { ...base, mode: 'note', messageCount: 0 };
}

export type CrmTeammate = { userId: string; name: string };

/**
 * The teammate an @word names: a whole-name or first-name match, ignoring
 * case. Null when nobody, or more than one person, fits. It never guesses.
 */
export function resolveMention(word: string, team: CrmTeammate[]): CrmTeammate | null {
  const key = word.trim().toLowerCase();
  if (!key) return null;
  const exact = team.filter((mate) => mate.name.trim().toLowerCase() === key);
  if (exact.length === 1) return exact[0];
  const first = team.filter((mate) => mate.name.trim().split(/\s+/)[0]?.toLowerCase() === key);
  return first.length === 1 ? first[0] : null;
}
