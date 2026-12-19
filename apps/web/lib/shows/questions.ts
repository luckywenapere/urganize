// The questions Chappi asks about a show, and how a show is described (#1623).
// Pure, so the words and the order are tested. The answers are the playbook's
// own tags (lib/shows/playbook.ts), so every stored answer matches a tip.

import {
  SHOW_CAREER_STAGES,
  SHOW_CROWDS,
  SHOW_ROOMS,
  SHOW_SETUPS,
  SHOW_SLOTS,
  SHOW_STYLES,
  songsForSlot,
} from './playbook';

export type ShowQuestion = {
  /** The key in the project's details. */
  key: 'crowd' | 'room' | 'setup' | 'slot' | 'career_stage' | 'style';
  question: string;
  options: ReadonlyArray<{ value: string; label: string }>;
};

const opts = <T extends string>(values: readonly T[], labels: Record<T, string>) =>
  values.map((value) => ({ value, label: labels[value] }));

/** Show facts first (asked each time), then the artist's own (asked once). */
export const SHOW_QUESTIONS: readonly ShowQuestion[] = [
  {
    key: 'crowd',
    question: 'Who is in the room?',
    options: opts(SHOW_CROWDS, { fans: 'Your fans', mixed: 'Mixed', strangers: 'New to you' }),
  },
  {
    key: 'room',
    question: 'What kind of room?',
    options: opts(SHOW_ROOMS, {
      club: 'Club',
      festival: 'Festival',
      hall: 'Concert hall',
      lounge: 'Lounge',
      church: 'Church',
      private: 'Private event',
    }),
  },
  {
    key: 'setup',
    question: 'How are you performing?',
    options: opts(SHOW_SETUPS, { band: 'Live band', dj: 'With a DJ', track: 'Backing track', acoustic: 'Acoustic' }),
  },
  {
    key: 'slot',
    question: 'Are you headlining?',
    options: opts(SHOW_SLOTS, { headliner: 'Headlining', support: 'Opening or support' }),
  },
  {
    key: 'career_stage',
    question: 'How many shows have you done?',
    options: opts(SHOW_CAREER_STAGES, { beginner: 'A few', growing: 'Quite a few', experienced: 'Lots' }),
  },
  {
    key: 'style',
    question: 'What is your energy on stage?',
    options: opts(SHOW_STYLES, { rage: 'High energy', serenade: 'Smooth and soulful', mixed: 'A bit of both' }),
  },
];

/** The first question still unanswered, or null when Chappi has all it needs. */
export function nextShowQuestion(details: Record<string, unknown>): ShowQuestion | null {
  return SHOW_QUESTIONS.find((q) => typeof details[q.key] !== 'string') ?? null;
}

/** The answer's words, for a fact already given. */
export function answerLabel(key: ShowQuestion['key'], value: unknown): string | null {
  const q = SHOW_QUESTIONS.find((item) => item.key === key);
  return q?.options.find((o) => o.value === value)?.label ?? null;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Sat 20 Dec" from "2026-12-20". */
export function showDayLabel(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS[weekday]} ${d} ${MONTHS[m - 1]}`;
}

/** Whole days from today to the show; negative once it has passed. */
export function daysUntil(day: string, today: string): number {
  const ms = (value: string) => {
    const [y, m, d] = value.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((ms(day) - ms(today)) / 86_400_000);
}

/** "Tonight", "Tomorrow", "In 5 days", "In 3 weeks", or null once it is over. */
export function countdownLabel(day: string, today: string): string | null {
  const n = daysUntil(day, today);
  if (n < 0) return null;
  if (n === 0) return 'Tonight';
  if (n === 1) return 'Tomorrow';
  if (n < 14) return `In ${n} days`;
  return `In ${Math.floor(n / 7)} weeks`;
}

/** "30 min set · about 7 songs", or null with no set length. */
export function setLengthLine(minutes: unknown): string | null {
  if (typeof minutes !== 'number' || minutes <= 0) return null;
  const songs = songsForSlot(minutes);
  return songs > 0 ? `${minutes} min set · about ${songs} songs` : `${minutes} min set`;
}

/** Which week of prep it is, for rotating the tip: counts down to the show. */
export function prepWeekIndex(day: string, today: string): number {
  return Math.max(0, Math.floor(daysUntil(day, today) / 7));
}
