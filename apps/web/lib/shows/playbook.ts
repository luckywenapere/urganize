// The performance playbook as data (issue #1623).
//
// Source of truth: "Urganize Business/Product/Performance playbook.md"
// (18 Dec 2026, web research plus Gemini). Each step and tip names the
// playbook section it came from. Chappi only tailors what is written here,
// the same rule as rollout plans: it never invents advice.
//
// Everything in this file is pure, so the plan a show gets is testable.

export const SHOW_CAREER_STAGES = ['beginner', 'growing', 'experienced'] as const;
export type ShowCareerStage = (typeof SHOW_CAREER_STAGES)[number];

export const SHOW_STYLES = ['rage', 'serenade', 'mixed'] as const;
export type ShowStyle = (typeof SHOW_STYLES)[number];

export const SHOW_ROOMS = ['club', 'festival', 'hall', 'lounge', 'church', 'private'] as const;
export type ShowRoom = (typeof SHOW_ROOMS)[number];

export const SHOW_CROWDS = ['fans', 'mixed', 'strangers'] as const;
export type ShowCrowd = (typeof SHOW_CROWDS)[number];

export const SHOW_SLOTS = ['headliner', 'support'] as const;
export type ShowSlot = (typeof SHOW_SLOTS)[number];

export const SHOW_SETUPS = ['band', 'dj', 'track', 'acoustic'] as const;
export type ShowSetup = (typeof SHOW_SETUPS)[number];

/** What Chappi knows about the artist (asked once) and the show (asked each time).
 *  Every field is optional: an unanswered question means "all". */
export type ShowFacts = {
  stage?: ShowCareerStage | null;
  style?: ShowStyle | null;
  room?: ShowRoom | null;
  crowd?: ShowCrowd | null;
  slot?: ShowSlot | null;
  setup?: ShowSetup | null;
  setMinutes?: number | null;
};

/** Who a step or tip is for. A missing key means it fits everyone. */
type Fit = {
  stage?: readonly ShowCareerStage[];
  style?: readonly ShowStyle[];
  room?: readonly ShowRoom[];
  crowd?: readonly ShowCrowd[];
  slot?: readonly ShowSlot[];
  setup?: readonly ShowSetup[];
};

/** True when the facts fit. An unknown fact never rules a step out. */
export function fits(fit: Fit, facts: ShowFacts): boolean {
  const keys = ['stage', 'style', 'room', 'crowd', 'slot', 'setup'] as const;
  for (const key of keys) {
    const allowed = fit[key] as readonly string[] | undefined;
    const value = facts[key];
    if (!allowed || value == null) continue;
    if (!allowed.includes(value)) return false;
  }
  return true;
}

export type PrepStep = {
  id: string;
  /** The thing to do, as Home and the message say it. */
  title: string;
  /** Days before the show (negative) or after (positive). 0 is show day. */
  offsetDays: number;
  /** Essential steps move to today on a short runway; the rest are dropped. */
  essential: boolean;
  fit: Fit;
  /** Playbook section, for review. */
  source: string;
};

export const PREP_STEPS: readonly PrepStep[] = [
  { id: 'pick_set', title: 'Pick your songs and mark two you can cut', offsetDays: -21, essential: true, fit: {}, source: '2.1, 2.5, 2.7' },
  { id: 'rehearse_songs', title: 'Rehearse the songs until they are tight', offsetDays: -14, essential: false, fit: {}, source: '3.1' },
  { id: 'post_before', title: 'Post the show: venue, time and ticket link', offsetDays: -7, essential: false, fit: { room: ['club', 'festival', 'hall', 'lounge'] }, source: '3.10' },
  { id: 'full_run', title: 'Run the whole set in order, with your talk spots', offsetDays: -7, essential: true, fit: {}, source: '3.1, 1.4' },
  { id: 'send_setlist', title: 'Send your set list to the band, DJ and engineer', offsetDays: -5, essential: true, fit: { setup: ['band', 'dj'] }, source: '3.2' },
  { id: 'send_files', title: 'Send clean WAV files with your lead vocal removed', offsetDays: -5, essential: true, fit: { setup: ['dj', 'track'] }, source: '3.3, 3.4' },
  { id: 'voice_care', title: 'Start voice care: water every day and gentle warm-ups', offsetDays: -3, essential: false, fit: {}, source: '3.6' },
  { id: 'hand_signals', title: 'Agree hand signals with your team, including a stop signal', offsetDays: -2, essential: true, fit: { setup: ['band', 'dj'] }, source: '4.3, 1.7' },
  { id: 'travel', title: 'Plan your travel with an hour to spare', offsetDays: -1, essential: false, fit: {}, source: '3.7' },
  { id: 'soundcheck', title: 'Soundcheck: vocals first, and ask for what you need in your ears', offsetDays: 0, essential: true, fit: {}, source: '3.5, 4.4' },
  { id: 'record_show', title: 'Ask someone to record your set', offsetDays: 0, essential: false, fit: {}, source: '5.1' },
];

export type PlannedStep = { id: string; title: string; dueDate: string };

const DAY_MS = 86_400_000;

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * The prep plan for one show: the steps that fit, dated back from the show.
 * A step that would already be overdue is moved to today when it is essential
 * and left out otherwise, so a show added late never starts with overdue work.
 * Dates are calendar days (YYYY-MM-DD).
 */
export function buildPrepPlan(facts: ShowFacts, showDate: string, today: string): PlannedStep[] {
  if (showDate < today) return [];
  const steps: PlannedStep[] = [];
  for (const step of PREP_STEPS) {
    if (!fits(step.fit, facts)) continue;
    let due = addDays(showDate, step.offsetDays);
    if (due < today) {
      if (!step.essential) continue;
      due = today;
    }
    steps.push({ id: step.id, title: step.title, dueDate: due });
  }
  return steps.sort((a, b) => (a.dueDate === b.dueDate ? 0 : a.dueDate < b.dueDate ? -1 : 1));
}

/** About how many songs fit a slot: 3.5 minutes a song plus 30 seconds between,
 *  so a 30 minute slot is 7 and a 45 minute slot is 11 (2.7). */
export function songsForSlot(minutes: number): number {
  if (!Number.isFinite(minutes) || minutes <= 0) return 0;
  return Math.max(1, Math.floor(minutes / 4));
}

export type ShowTip = { id: string; text: string; fit: Fit; source: string };

export const SHOW_TIPS: readonly ShowTip[] = [
  { id: 'open_known', text: 'Open with a song you can play in your sleep, not your newest.', fit: {}, source: '1.1' },
  { id: 'strangers_hook', text: 'This crowd does not know you yet. Lead with your clearest hook and say who you are once.', fit: { crowd: ['strangers', 'mixed'] }, source: '1.1, 6 Crowd' },
  { id: 'own_stage', text: 'Walk on like the room is yours, and give the crowd one simple instruction early.', fit: { stage: ['beginner', 'growing'], style: ['rage', 'mixed'] }, source: '1.2' },
  { id: 'talk_little', text: 'Pick two or three places to talk and know your first and last line.', fit: {}, source: '1.4' },
  { id: 'support_hold_back', text: 'As support, leave them wanting one more song and finish on time.', fit: { slot: ['support'] }, source: '1.5, 2.7' },
  { id: 'end_strong', text: 'End on the song everyone can sing, so they leave singing it.', fit: {}, source: '2.5' },
  { id: 'no_dead_air', text: 'Plan how each song flows into the next. Silence loses a room fast.', fit: { style: ['rage', 'mixed'] }, source: '2.3' },
  { id: 'serenade_silence', text: 'Silence is a tool in a slow set. Hold eye contact with one part of the room at a time.', fit: { style: ['serenade'] }, source: '6 Style' },
  { id: 'live_vocal', text: 'Never sing over your own recorded vocal. Crowds film it and call it miming.', fit: { setup: ['dj', 'track'] }, source: '3.4, 7.1' },
  { id: 'safety', text: 'If you see a fall or a surge, stop the music and point security to the spot.', fit: { style: ['rage', 'mixed'], room: ['club', 'festival'] }, source: '1.7' },
  { id: 'fresh_set', text: 'Keep the hits close to how fans know them, but change one or two slots this time.', fit: { stage: ['experienced'] }, source: '6 Career stage' },
  { id: 'private_celebrant', text: 'At a private event the celebrant is the centre. Keep the groove going and work with the MC.', fit: { room: ['private'] }, source: '7.4' },
];

/** The tips that fit, most specific first, so the first one is the most useful.
 *  Specific means matched by a fact we were actually given: a tip for
 *  beginners is not "specific" to someone who never said they are one. */
export function tipsFor(facts: ShowFacts): ShowTip[] {
  const specificity = (tip: ShowTip) =>
    Object.keys(tip.fit).filter((key) => facts[key as keyof ShowFacts] != null).length;
  return SHOW_TIPS.filter((tip) => fits(tip.fit, facts)).sort((a, b) => specificity(b) - specificity(a));
}

/** One tip per week: a different one each week until they run out, then round again. */
export function tipForWeek(facts: ShowFacts, weekIndex: number): ShowTip | null {
  const tips = tipsFor(facts);
  if (tips.length === 0) return null;
  const i = ((Math.floor(weekIndex) % tips.length) + tips.length) % tips.length;
  return tips[i];
}
