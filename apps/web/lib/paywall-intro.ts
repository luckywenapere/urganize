// The short screen between onboarding and the plan wall (#1609, Oyin approved
// docs/mocks/paywall-value-screen v2 on 18 Dec 2026). A title that explains
// itself and three short lines, built from the onboarding answers, then the
// wall. Pure, so the words are tested (lib/paywall-intro.test.ts).
//
// Every line is true of the app today and names nothing the team did not type.

import { shortDay, type CareerDraft } from '@/lib/career-onboarding';

export type PaywallIntro = {
  eyebrow: string;
  /** Shown while the lines tick in. */
  busyTitle: string;
  title: string;
  lines: [string, string, string];
};

const TEAM_LINE = 'Your team on one page';
const REMINDER_LINE = 'Reminders before anything slips';

export function paywallIntro(draft: CareerDraft | null, displayName: string): PaywallIntro {
  const first = displayName.trim().split(/\s+/)[0] || '';
  const eyebrow = first ? `Almost there, ${first}` : 'Almost there';
  const artists = (draft?.artists ?? []).filter((artist) => artist.name.trim());
  const self = draft?.who === 'artist';

  let busyTitle: string;
  let title: string;
  let lead: string;

  if (artists.length > 1) {
    busyTitle = 'Getting your roster ready';
    title = 'Your roster is ready to start.';
    lead = `${artists.length} artists, all in one place`;
  } else if (artists.length === 1) {
    const artist = artists[0];
    const name = artist.name.trim();
    if (artist.next === 'music_out') {
      busyTitle = self ? 'Getting your rollout ready' : `Getting ${name}’s rollout ready`;
      title = self ? 'Your rollout is ready to start.' : `${name}’s rollout is ready to start.`;
      const day = shortDay(artist.date);
      lead = day ? `Your release on ${day}, week by week` : 'Your release, week by week';
    } else {
      busyTitle = self ? 'Getting you set up' : `Getting ${name} set up`;
      title = self ? 'You’re ready for a plan.' : `${name} is ready for a plan.`;
      lead = self ? 'Your music, all in one place' : `${name}, all in one place`;
    }
  } else {
    busyTitle = 'Getting your team ready';
    title = 'Your team is ready to start.';
    lead = 'Every release, week by week';
  }

  return { eyebrow, busyTitle, title, lines: [lead, TEAM_LINE, REMINDER_LINE] };
}
