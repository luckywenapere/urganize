// The Home tab of the three phone tabs, step 3 (#1621, Oyin approved the mock
// docs/mocks/phone-three-tabs). Pure: the card picks, read by HomeTabPane.
//
// Order (decided 18 Dec): the morning brief, then your activities, then what
// your team did (step 4). The path from #1614 takes the activities slot while
// a rollout is before its release day, so that slot keeps one skeleton height.

import type { MorningBrief } from '@/lib/chappi/morning-brief';

/** How many of your activities the phone Home shows. */
export const PHONE_ACTIVITY_LIMIT = 3;

type BriefCarrier = { kind?: string; brief?: MorningBrief };

/** The newest brief written for `today` (YYYY-MM-DD, Lagos), or null. */
export function todaysBrief(messages: readonly BriefCarrier[], today: string): MorningBrief | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message.kind === 'brief' && message.brief && message.brief.date === today) return message.brief;
  }
  return null;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The card's two lines: "Morning brief · Sun 20 Dec" and the opening line. */
export function briefPreview(brief: MorningBrief): { heading: string; line: string } {
  const date = new Date(`${brief.date}T00:00:00Z`);
  const day = Number.isFinite(date.getTime())
    ? ` · ${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`
    : '';
  return { heading: `Morning brief${day}`, line: brief.lede.trim() || brief.greeting };
}

/** A plain greeting for a day with no brief yet. `hour` is Lagos time, 0 to 23. */
export function homeGreeting(hour: number, name: string | null | undefined): string {
  const part = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : 'evening';
  const first = String(name ?? '').trim().split(/\s+/)[0];
  return first ? `Good ${part}, ${first}` : `Good ${part}`;
}

/** Your activities, cut to the phone's three; the count stays the whole list. */
export function phoneActivities<R>(pick: { open: number; rows: R[] }): { open: number; rows: R[] } {
  return { open: pick.open, rows: pick.rows.slice(0, PHONE_ACTIVITY_LIMIT) };
}
