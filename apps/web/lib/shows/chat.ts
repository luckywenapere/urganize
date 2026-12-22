// Adding a show from chat (#1650, mock screen 4). Chappi hears "I'm performing
// at Hard Rock on the 20th" and asks "Add Hard Rock, Sun 20 Dec, to your
// shows?" with Yes and Not yet. Nothing is added without the tap. Pure, so
// the checks and the card's words are tested.

import { showDayLabel } from './questions';

export type ShowFromChat = {
  venue: string;
  showDate: string;
  showTime: string | null;
  setMinutes: number | null;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function isRealDay(value: string): boolean {
  if (!DAY.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Checks what the model heard, in words Chappi can say back. */
export function parseShowFromChat(
  args: Record<string, unknown>,
  today: string
): { ok: true; value: ShowFromChat } | { ok: false; error: string } {
  const venue = typeof args.venue === 'string' ? args.venue.trim().replace(/\s+/g, ' ') : '';
  if (!venue) return { ok: false, error: 'Ask where the show is, then pass venue.' };
  if (venue.length > 120) return { ok: false, error: 'Keep the venue under 120 characters.' };

  const showDate = typeof args.showDate === 'string' ? args.showDate.trim() : '';
  if (!showDate) return { ok: false, error: 'Ask which day the show is, then pass showDate as YYYY-MM-DD.' };
  if (!isRealDay(showDate)) return { ok: false, error: 'showDate must be a real day, written YYYY-MM-DD.' };
  if (showDate < today) return { ok: false, error: 'That day has passed. Only shows still coming can be added.' };

  const rawTime = typeof args.showTime === 'string' ? args.showTime.trim() : '';
  if (rawTime && !TIME.test(rawTime)) return { ok: false, error: 'showTime must be 24-hour HH:MM, like 21:30.' };

  const rawMinutes = args.setMinutes;
  let setMinutes: number | null = null;
  if (rawMinutes !== undefined && rawMinutes !== null) {
    if (typeof rawMinutes !== 'number' || !Number.isInteger(rawMinutes) || rawMinutes < 5 || rawMinutes > 240) {
      return { ok: false, error: 'setMinutes must be a whole number of minutes from 5 to 240.' };
    }
    setMinutes = rawMinutes;
  }

  return { ok: true, value: { venue, showDate, showTime: rawTime || null, setMinutes } };
}

/** The card: one question, Yes or Not yet. The artist is named only when the
 *  team has more than one, so a solo artist reads the shortest sentence. */
export function showCardText(
  show: ShowFromChat,
  artist: { name: string; onlyArtist: boolean }
): { title: string; detail: string; confirmLabel: string; cancelLabel: string } {
  const who = artist.onlyArtist ? 'your' : `${artist.name}'s`;
  return {
    title: `Add ${show.venue}, ${showDayLabel(show.showDate)}, to ${who} shows?`,
    detail: 'Chappi plans the prep back from the day.',
    confirmLabel: 'Yes',
    cancelLabel: 'Not yet',
  };
}

/** The details a new show is saved with. Only what was said is written. */
export function showDetailsFromChat(show: ShowFromChat): Record<string, string | number> {
  return {
    show_date: show.showDate,
    venue: show.venue,
    ...(show.showTime ? { show_time: show.showTime } : {}),
    ...(show.setMinutes ? { set_minutes: show.setMinutes } : {}),
  };
}
