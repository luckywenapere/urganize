// Onboarding for a whole music career, not one release (#1516, Oyin approved
// docs/mocks/onboarding-v4 on 4 Dec 2026). Questions come first and the
// account only after, so the answers live in the browser until then (they
// survive the Google round trip because they are in localStorage).
//
//   1 Who are you in music?       artist, manager or label
//   2 Your artist name / roster   one name, or every artist as a chip
//   3 What's going on right now?  several can be true
//   4 What's the hardest part?    their words (how they talk.md), one line back
//   5 What's next for each?       music out (with a day), new music, or nothing
//   6 Your roster, in one place   built from the answers and the real playbook
//   7 Save it                     the account
//   8 Bring them in               a WhatsApp link per artist
//   9 Pick your plan              no timer, every price in full
//
// Shows were in the mock and are not here: they left the app in v1.155.0.
//
// Pure apart from the three storage helpers at the end, so the rules are tested
// (lib/career-onboarding.test.ts).

import { getTemplate } from '@/lib/release-templates/loader';
import type { TeamWhoFor } from '@/lib/team-who-for';
import type { PricingTierId } from '@urganize/pricing';

export type CareerWho = TeamWhoFor;
export type CareerGoing = 'new_music' | 'music_out' | 'getting_heard' | 'team';
export type CareerHardest = 'no_structure' | 'doing_everything' | 'money' | 'metadata';
export type CareerNextKind = 'music_out' | 'new_music' | 'none';
export type CareerStep = 'who' | 'artists' | 'going' | 'hardest' | 'next' | 'roster';

export type CareerArtist = {
  name: string;
  next: CareerNextKind;
  /** YYYY-MM-DD, or '' for no day yet. Only read when next is music_out. */
  date: string;
};

export type CareerDraft = {
  v: 1;
  who: CareerWho | null;
  artists: CareerArtist[];
  going: CareerGoing[];
  hardest: CareerHardest | null;
  step: CareerStep;
  /** All six answered, so the account screen asks to save them. */
  done: boolean;
  at: number;
};

export const CAREER_STEPS: readonly CareerStep[] = ['who', 'artists', 'going', 'hardest', 'next', 'roster'];
/** Six questions, the account, the invites and the plan. The loading page is not a page. */
export const CAREER_TOTAL_PAGES = 9;
export const MAX_CAREER_ARTISTS = 10;
export const MAX_ARTIST_NAME = 120;

export const CAREER_HOOK = 'A music career shouldn’t run on a group chat.';

export const CAREER_WHO_OPTIONS: ReadonlyArray<{ value: CareerWho; label: string }> = [
  { value: 'artist', label: 'An artist' },
  { value: 'manager', label: 'A manager' },
  { value: 'label', label: 'A label' },
];

export const CAREER_GOING_OPTIONS: ReadonlyArray<{ value: CareerGoing; label: string }> = [
  { value: 'new_music', label: 'Making new music' },
  { value: 'music_out', label: 'Putting music out' },
  { value: 'getting_heard', label: 'Getting heard' },
  { value: 'team', label: 'Building the team' },
];

/** Their words, from the quotes in Urganize Business/Marketing/shared-knowledge/how they talk.md. */
export function hardestOptions(who: CareerWho | null): ReadonlyArray<{ value: CareerHardest; label: string }> {
  if (who === 'artist') {
    return [
      { value: 'doing_everything', label: 'I’m doing everything myself' },
      { value: 'no_structure', label: 'There’s no structure' },
      { value: 'money', label: 'No money for promo' },
      { value: 'metadata', label: 'Metadata and paperwork get mixed up' },
    ];
  }
  return [
    { value: 'no_structure', label: 'There’s no structure' },
    { value: 'doing_everything', label: 'I’m doing everything' },
    { value: 'money', label: 'The money and the timeline' },
    { value: 'metadata', label: 'Metadata and paperwork get mixed up' },
  ];
}

/** One line back, true of the app today. */
export function hardestReply(hardest: CareerHardest, who: CareerWho | null): string {
  if (hardest === 'no_structure') return 'Everything goes in one plan, so everyone knows what’s next.';
  if (hardest === 'doing_everything') {
    return who === 'artist'
      ? 'One list for all of it, from the next record to the next drop. You see what’s next, and who’s doing it.'
      : 'Each person sees their own jobs, so they stop coming to you for each one.';
  }
  if (hardest === 'money') {
    return who === 'artist'
      ? 'Your plan fits the budget you have, even if it’s zero.'
      : 'Your plan fits the budget you have, with every date in one place.';
  }
  return 'Credits and song details live with each song.';
}

export function artistsHeading(who: CareerWho | null): { title: string; sub: string } {
  if (who === 'artist') return { title: 'What’s your artist name?', sub: 'As fans know it.' };
  if (who === 'label') return { title: 'Which artists are on your roster?', sub: 'Add everyone, even the ones who are quiet right now.' };
  return { title: 'Who do you manage?', sub: 'Add everyone, even the ones who are quiet right now.' };
}

export function goingHeading(who: CareerWho | null): string {
  return who === 'artist' ? 'What’s going on for you right now?' : 'What’s going on for them right now?';
}

export function nextHeading(who: CareerWho | null): { title: string; sub: string } {
  if (who === 'artist') return { title: 'What’s next for you?', sub: 'You can change it later.' };
  return { title: 'What’s next for each of them?', sub: 'One thing each is enough. Skip any.' };
}

export const NEXT_OPTIONS: ReadonlyArray<{ value: CareerNextKind; label: string }> = [
  { value: 'music_out', label: 'Music out' },
  { value: 'new_music', label: 'New music' },
  { value: 'none', label: 'Nothing yet' },
];

export function emptyCareerDraft(now: number = Date.now()): CareerDraft {
  return { v: 1, who: null, artists: [], going: [], hardest: null, step: 'who', done: false, at: now };
}

const isYmd = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value);

/** Trimmed, single spaces, capped. */
export function cleanName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, MAX_ARTIST_NAME);
}

/** Add an artist. An artist account has exactly one: their own name. */
export function addCareerArtist(draft: CareerDraft, rawName: string): CareerDraft {
  const name = cleanName(rawName);
  if (!name) return draft;
  if (draft.who === 'artist') {
    const current = draft.artists[0];
    return { ...draft, artists: [{ name, next: current?.next ?? 'none', date: current?.date ?? '' }] };
  }
  if (draft.artists.some((artist) => artist.name.toLowerCase() === name.toLowerCase())) return draft;
  if (draft.artists.length >= MAX_CAREER_ARTISTS) return draft;
  return { ...draft, artists: [...draft.artists, { name, next: 'none', date: '' }] };
}

export function removeCareerArtist(draft: CareerDraft, index: number): CareerDraft {
  return { ...draft, artists: draft.artists.filter((_, i) => i !== index) };
}

export function setCareerArtistNext(draft: CareerDraft, index: number, next: CareerNextKind, date = ''): CareerDraft {
  return {
    ...draft,
    artists: draft.artists.map((artist, i) => (i === index ? { ...artist, next, date: next === 'music_out' ? date : '' } : artist)),
  };
}

export function toggleCareerGoing(draft: CareerDraft, value: CareerGoing): CareerDraft {
  const going = draft.going.includes(value) ? draft.going.filter((item) => item !== value) : [...draft.going, value];
  return { ...draft, going: CAREER_GOING_OPTIONS.map((option) => option.value).filter((option) => going.includes(option)) };
}

/** What stops this page moving on, or '' when nothing does. */
export function careerStepBlocker(step: CareerStep, draft: CareerDraft, todayYmd: string): string {
  if (step === 'who') return draft.who ? '' : 'Pick one.';
  if (step === 'artists') {
    if (!draft.artists.some((artist) => cleanName(artist.name))) return draft.who === 'artist' ? 'Add your artist name.' : 'Add at least one artist.';
    return '';
  }
  if (step === 'going') return draft.going.length ? '' : 'Pick at least one.';
  if (step === 'hardest') return draft.hardest ? '' : 'Pick one.';
  if (step === 'next') {
    for (const artist of draft.artists) {
      if (artist.next === 'music_out' && artist.date && (!isYmd(artist.date) || artist.date < todayYmd)) {
        return `That day has passed for ${artist.name}.`;
      }
    }
  }
  return '';
}

export function nextCareerStep(step: CareerStep): CareerStep | null {
  const index = CAREER_STEPS.indexOf(step);
  return index < 0 || index >= CAREER_STEPS.length - 1 ? null : CAREER_STEPS[index + 1];
}

export function previousCareerStep(step: CareerStep): CareerStep | null {
  const index = CAREER_STEPS.indexOf(step);
  return index <= 0 ? null : CAREER_STEPS[index - 1];
}

/** 1 to 6 for the questions, 7 save, 8 invites, 9 the plan. */
export function careerPageNumber(page: CareerStep | 'save' | 'invite' | 'plan'): number {
  if (page === 'save') return 7;
  if (page === 'invite') return 8;
  if (page === 'plan') return 9;
  return CAREER_STEPS.indexOf(page) + 1;
}

export function careerProgress(page: CareerStep | 'save' | 'invite' | 'plan'): number {
  return Math.round((careerPageNumber(page) / CAREER_TOTAL_PAGES) * 100);
}

export function shortDay(ymd: string): string {
  if (!isYmd(ymd)) return '';
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** "New music out · 29 Jan", "New music in the works", "Nothing planned yet". */
export function careerNextLine(artist: CareerArtist): string {
  if (artist.next === 'music_out') return artist.date ? `Music out · ${shortDay(artist.date)}` : 'Music out · no day yet';
  if (artist.next === 'new_music') return 'New music in the works';
  return 'Nothing planned yet';
}

const addDays = (ymd: string, days: number): string => {
  const date = new Date(`${ymd}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

export type RosterStep = { title: string; when: string };
export type RosterEntry = { name: string; heading: string; steps: RosterStep[] };

/**
 * Page 6. Music out with a day: the next three steps of the real single
 * playbook from today on, dated from their day. New music: what a record in
 * the making holds. Never a made-up task.
 */
export function rosterPreview(draft: CareerDraft, todayYmd: string): RosterEntry[] {
  return draft.artists.map((artist) => {
    if (artist.next === 'music_out' && artist.date) {
      const steps = getTemplate('single')
        .tasks.map((task) => ({ title: task.title, due: addDays(artist.date, task.offset_days) }))
        .filter((task) => task.due >= todayYmd)
        .sort((a, b) => a.due.localeCompare(b.due))
        .slice(0, 3)
        .map((task) => ({ title: task.title, when: shortDay(task.due) }));
      return { name: artist.name, heading: `Music out · ${shortDay(artist.date)}`, steps };
    }
    if (artist.next === 'music_out') {
      return {
        name: artist.name,
        heading: 'Music out',
        steps: [
          { title: 'Pick the release day', when: 'next' },
          { title: 'Lock the master file', when: 'then' },
          { title: 'Choose distributor and confirm account is active', when: 'then' },
        ],
      };
    }
    if (artist.next === 'new_music') {
      return {
        name: artist.name,
        heading: 'The next record',
        steps: [
          { title: 'List the songs in progress', when: 'next' },
          { title: 'Book the next session', when: 'then' },
          { title: 'Add who is working on it', when: 'then' },
        ],
      };
    }
    return { name: artist.name, heading: 'Nothing planned yet', steps: [{ title: 'Add what comes next when it comes', when: 'any time' }] };
  });
}

/**
 * The line under "Here's your roster, in one place." An artist gets none: the
 * heading already says "in one place" and a second line only repeated it (#1551).
 */
export function rosterSummary(draft: CareerDraft): string {
  const count = draft.artists.length;
  const coming = draft.artists.filter((artist) => artist.next !== 'none').length;
  if (draft.who === 'artist') return '';
  const artists = `${count} ${count === 1 ? 'artist' : 'artists'}`;
  return coming ? `${artists}, ${coming} ${coming === 1 ? 'thing' : 'things'} coming up. Tap a name.` : `${artists}. Tap a name.`;
}

/**
 * The line under "Save your music" (#1551). It names whose plan is being saved,
 * which the row of initials used to show.
 */
export function careerSaveLine(draft: CareerDraft): string {
  const names = draft.artists.map((artist) => cleanName(artist.name)).filter(Boolean);
  const whose = names.length === 1 ? `${names[0]}’s plan` : names.length > 1 ? `the plan for ${names.length} artists` : 'your plan';
  return `So ${whose} is here tomorrow, and your team can join you.`;
}

export type CareerSave =
  | { kind: 'rollout'; artistName: string; releaseDate: string | null }
  | { kind: 'record'; artistName: string }
  | { kind: 'artist'; artistName: string };

/** What saving makes, in order. Every artist ends up on the roster. */
export function buildCareerSaves(draft: CareerDraft): CareerSave[] {
  return draft.artists
    .map((artist) => ({ ...artist, name: cleanName(artist.name) }))
    .filter((artist) => artist.name)
    .map((artist): CareerSave => {
      if (artist.next === 'music_out') return { kind: 'rollout', artistName: artist.name, releaseDate: artist.date || null };
      if (artist.next === 'new_music') return { kind: 'record', artistName: artist.name };
      return { kind: 'artist', artistName: artist.name };
    });
}

/** The lines on the loading page, each the real work being done. */
export function careerLoadingLines(draft: CareerDraft): string[] {
  const names = draft.artists.map((artist) => cleanName(artist.name)).filter(Boolean);
  const lines = [
    names.length === 1
      ? `Adding ${names[0]}`
      : `Adding ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`,
  ];
  for (const artist of draft.artists) {
    if (artist.next === 'music_out') lines.push(`${artist.name}’s music out, week by week`);
    else if (artist.next === 'new_music') lines.push(`${artist.name}’s next record`);
  }
  lines.push(draft.who === 'artist' ? 'Opening your music' : 'Opening your roster');
  return lines;
}

/** The WhatsApp message. Their own name is not in it: WhatsApp shows who sent it. */
export function careerInviteMessage(artist: CareerArtist, url: string): string {
  const first = artist.name.split(/\s+/)[0] || artist.name;
  const what =
    artist.next === 'music_out' ? 'your next drop' : artist.next === 'new_music' ? 'the next record' : 'our work';
  return `${first}, I’ve put ${what} on Urganize. Your jobs are in it. Tap to join: ${url}`;
}

export const CAREER_PLAN_TABS: ReadonlyArray<{ value: CareerWho; label: string; tiers: readonly PricingTierId[] }> = [
  { value: 'artist', label: 'Artist', tiers: ['solo', 'solo_plus'] },
  { value: 'manager', label: 'Manager', tiers: ['manager', 'pro'] },
  { value: 'label', label: 'Label', tiers: ['pro', 'label'] },
];

// ── Storage ────────────────────────────────────────────────────────────────

export const CAREER_DRAFT_KEY = 'urganize.onboarding.career';
/** A week: long enough to come back to, short enough not to haunt a shared laptop. */
export const CAREER_DRAFT_MAX_MS = 7 * 24 * 60 * 60 * 1000;

export function parseCareerDraft(raw: string | null, now: number): CareerDraft | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<CareerDraft> | null;
    if (!value || value.v !== 1 || typeof value.at !== 'number') return null;
    if (now - value.at > CAREER_DRAFT_MAX_MS || value.at > now + 60_000) return null;
    const who = value.who === 'artist' || value.who === 'manager' || value.who === 'label' ? value.who : null;
    const artists = Array.isArray(value.artists)
      ? value.artists
          .filter((artist): artist is CareerArtist => Boolean(artist && typeof artist.name === 'string' && artist.name.trim()))
          .slice(0, MAX_CAREER_ARTISTS)
          .map((artist): CareerArtist => ({
            name: artist.name.trim().slice(0, MAX_ARTIST_NAME),
            next: artist.next === 'music_out' || artist.next === 'new_music' ? artist.next : 'none',
            date: typeof artist.date === 'string' && isYmd(artist.date) ? artist.date : '',
          }))
      : [];
    const going = Array.isArray(value.going)
      ? CAREER_GOING_OPTIONS.map((option) => option.value).filter((option) => (value.going as unknown[]).includes(option))
      : [];
    const hardest =
      value.hardest === 'no_structure' || value.hardest === 'doing_everything' || value.hardest === 'money' || value.hardest === 'metadata'
        ? value.hardest
        : null;
    const step = CAREER_STEPS.includes(value.step as CareerStep) ? (value.step as CareerStep) : 'who';
    return { v: 1, who, artists, going, hardest, step, done: value.done === true && Boolean(who && artists.length), at: value.at };
  } catch {
    return null;
  }
}

export function readCareerDraft(now: number = Date.now()): CareerDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    return parseCareerDraft(window.localStorage.getItem(CAREER_DRAFT_KEY), now);
  } catch {
    return null;
  }
}

export function writeCareerDraft(draft: CareerDraft, now: number = Date.now()): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CAREER_DRAFT_KEY, JSON.stringify({ ...draft, at: now }));
  } catch {
    // Blocked storage: the answers live for this page only.
  }
}

export function clearCareerDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CAREER_DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
}
