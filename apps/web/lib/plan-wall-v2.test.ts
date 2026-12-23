import { afterEach, describe, expect, it, vi } from 'vitest';
import { PRICING_TIERS, type PricingTierId } from '@urganize/pricing';
import { HOME_PATH } from './home-path';
import {
  keepPaidRollout,
  paidScreen,
  readPaidRollout,
  nextPaymentDay,
  pickWallRelease,
  planRowPrice,
  planRowWho,
  planTicks,
  plansAbove,
  resolveWallSituation,
  wallBandText,
  wallBandTier,
  wallChoices,
  isWallFirstPlan,
  wallCharge,
  wallDate,
  wallHeading,
  wallOffer,
  wallSmallPrint,
  wallTalk,
  wallTitle,
  wallUpgradeCharge,
  type WallRelease,
} from './plan-wall-v2';

const NOW = new Date('2026-12-18T10:00:00Z');
const WALL: PricingTierId[] = ['solo', 'solo_plus', 'manager', 'pro'];
const release = (over: Partial<WallRelease> = {}): WallRelease => ({
  title: 'Lagos Love',
  releaseDate: '2027-02-14',
  stepsTotal: 64,
  stepsOpen: 41,
  ...over,
});

describe('the switch', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });
  const load = async (value?: string) => {
    vi.resetModules();
    if (value !== undefined) vi.stubEnv('NEXT_PUBLIC_FEATURE_PLAN_WALL_V2', value);
    return (await import('./plan-wall-v2')).isPlanWallV2Enabled();
  };
  it('is on unless set to false', async () => {
    expect(await load()).toBe(true);
    expect(await load('true')).toBe(true);
    expect(await load('false')).toBe(false);
    expect(await load(' FALSE ')).toBe(false);
  });
});

describe('resolveWallSituation', () => {
  it('asks in the old wall’s order: moving up, then lapsed, then first plan, then trial ended', () => {
    expect(resolveWallSituation({ isUpgradeIntent: true, isReadOnly: true, isFirstPlan: true })).toBe('upgrade');
    expect(resolveWallSituation({ isUpgradeIntent: false, isReadOnly: true, isFirstPlan: true })).toBe('lapsed');
    expect(resolveWallSituation({ isUpgradeIntent: false, isReadOnly: false, isFirstPlan: true })).toBe('first_plan');
    expect(resolveWallSituation({ isUpgradeIntent: false, isReadOnly: false, isFirstPlan: false })).toBe('trial_ended');
  });
});

describe('dates', () => {
  it('leaves the year off in the year we are in and says it otherwise', () => {
    expect(wallDate('2026-12-18', NOW)).toBe('18 Dec');
    expect(wallDate('2027-02-14', NOW)).toBe('14 Feb 2027');
    expect(wallDate('not a date', NOW)).toBeNull();
    expect(wallDate(null, NOW)).toBeNull();
  });
  it('finds the same day one period on and stays inside a short month', () => {
    expect(nextPaymentDay(NOW, 'monthly').toISOString().slice(0, 10)).toBe('2027-01-18');
    expect(nextPaymentDay(NOW, 'annual').toISOString().slice(0, 10)).toBe('2027-12-18');
    expect(nextPaymentDay(new Date('2027-01-31T08:00:00Z'), 'monthly').toISOString().slice(0, 10)).toBe('2027-02-28');
  });
});

describe('wallHeading: a first plan', () => {
  it('names the song, the steps and drop day', () => {
    expect(wallHeading({ situation: 'first_plan', facts: { nextRelease: release() }, now: NOW })).toEqual({
      headline: 'Your drop for “Lagos Love” is ready.',
      line: '64 steps to drop day, 14 Feb 2027. Pick a plan to open it.',
    });
  });
  it('drops what it does not know and never shows a day that has passed', () => {
    const line = (over: Partial<WallRelease>) =>
      wallHeading({ situation: 'first_plan', facts: { nextRelease: release(over) }, now: NOW }).line;
    expect(line({ releaseDate: null })).toBe('64 steps, planned for you. Pick a plan to open it.');
    expect(line({ releaseDate: '2026-11-01' })).toBe('64 steps, planned for you. Pick a plan to open it.');
    expect(line({ stepsTotal: null })).toBe('Drop day is 14 Feb 2027. Pick a plan to open it.');
    expect(line({ stepsTotal: 0, releaseDate: null })).toBe('Pick a plan to open it.');
    expect(line({ stepsTotal: 1 })).toBe('1 step to drop day, 14 Feb 2027. Pick a plan to open it.');
  });
  it('keeps today’s headline for a team with no drop', () => {
    expect(wallHeading({ situation: 'first_plan', facts: null, now: NOW })).toEqual({
      headline: 'Run your music like a pro.',
      line: 'Pick a plan to start.',
    });
  });
  it('cuts a long title so the headline stays short', () => {
    const cut = wallTitle('The Longest Song Title Anybody Ever Gave A Single');
    expect(cut.length).toBeLessThanOrEqual(28);
    expect(cut.endsWith('…')).toBe(true);
    expect(wallTitle('  Lagos   Love ')).toBe('Lagos Love');
  });
});

describe('wallHeading: trial ended and lapsed', () => {
  it('says the drop is waiting and counts the steps left', () => {
    expect(wallHeading({ situation: 'trial_ended', facts: { nextRelease: release() }, now: NOW })).toEqual({
      headline: 'Your drop for “Lagos Love” is waiting.',
      line: '41 steps left to drop day, 14 Feb 2027. Pick a plan to carry on.',
    });
    expect(wallHeading({ situation: 'trial_ended', facts: {}, now: NOW }).headline).toBe('Pick up where you left off.');
  });
  it('leads a lapsed team with the day its plan ended', () => {
    expect(wallHeading({ situation: 'lapsed', facts: { planEndedAt: '2026-12-03T09:00:00Z' }, now: NOW })).toEqual({
      headline: 'Your plan ended on 3 Dec.',
      line: 'Everything is saved and you can still look. Pick a plan to make changes again.',
    });
    expect(wallHeading({ situation: 'lapsed', facts: {}, now: NOW }).headline).toBe('Your plan has ended.');
  });
});

describe('wallHeading: moving up', () => {
  const up = (over: Partial<Parameters<typeof wallHeading>[0]>) =>
    wallHeading({ situation: 'upgrade', now: NOW, currentTier: 'manager', targetTier: 'pro', ...over });
  const pro = PRICING_TIERS.manager.limits;
  const plus = PRICING_TIERS.pro.limits;

  it('leads with the limit the team hit, in its own numbers', () => {
    expect(up({ need: 'artists', usage: { artists: pro.artists, seats: 2, activeReleases: 1 } })).toEqual({
      headline: `You have used ${pro.artists} of ${pro.artists} artists.`,
      line: `Pro Plus holds ${plus.artists} artists and ${plus.seats} people.`,
    });
    expect(up({ need: 'seats', usage: { artists: 1, seats: pro.seats, activeReleases: 1 } }).headline).toBe(
      `You have ${pro.seats} of ${pro.seats} people on your team.`
    );
    expect(up({ need: 'active_releases', usage: { artists: 1, seats: 1, activeReleases: pro.activeReleases } })).toEqual({
      headline: `You have ${pro.activeReleases} of ${pro.activeReleases} drops running.`,
      line: `Pro Plus runs ${plus.activeReleases} drops at once.`,
    });
    expect(up({ need: 'urgans_monthly_actions' }).line).toBe(
      `Pro Plus gives you ${PRICING_TIERS.pro.urgansMonthlyCredits} a month, up from ${PRICING_TIERS.manager.urgansMonthlyCredits}.`
    );
  });
  it('never claims a limit is used up when the count says otherwise or is unknown', () => {
    expect(up({ need: 'artists', usage: { artists: 1, seats: 1, activeReleases: 1 } }).headline).toBe('Move up a plan.');
    expect(up({ need: 'artists', usage: null }).headline).toBe('Move up a plan.');
    expect(up({ targetTier: null })).toEqual({ headline: 'Move up a plan.', line: 'Pick the plan that fits your team now.' });
  });
});

describe('the plan rows', () => {
  it('gives every plan on the wall exactly three ticks, with its own numbers', () => {
    for (const tier of WALL) {
      for (const interval of ['monthly', 'annual'] as const) {
        const ticks = planTicks(tier, interval);
        expect(ticks).toHaveLength(3);
        expect(ticks.every((tick) => tick.length > 0 && tick.length <= 60)).toBe(true);
        expect(ticks[2]).toBe(`${PRICING_TIERS[tier].urgansMonthlyCredits.toLocaleString('en-US')} AI credits a month`);
      }
      expect(planRowWho(tier).length).toBeLessThanOrEqual(30);
    }
    expect(planTicks('manager', 'monthly')[1]).toBe(
      `${PRICING_TIERS.manager.limits.seats} people, ${PRICING_TIERS.manager.limits.activeReleases} drops at once`
    );
  });
  it('only says stores are included on the period that includes them', () => {
    expect(planTicks('solo_plus', 'annual')[1]).toContain('included');
    expect(planTicks('solo_plus', 'monthly')[1]).toContain('on yearly plans');
    expect(planTicks('solo', 'annual').join(' ')).not.toContain('stores');
  });
  it('shows the year price with what it is a month', () => {
    expect(planRowPrice('manager', 'monthly', 'NGN')).toEqual({ amount: '₦15,000', per: '/month', monthly: null });
    expect(planRowPrice('manager', 'annual', 'NGN')).toEqual({ amount: '₦150,000', per: '/year', monthly: '₦12,500 a month' });
    expect(planRowPrice('manager', 'annual', 'USD')?.amount).toBe('$280');
    expect(planRowPrice('label', 'monthly', 'NGN')).toBeNull();
  });
  it('words the band for who the team is', () => {
    expect(wallBandText('first_plan', 'independent_artist')).toBe('Recommended for artists');
    expect(wallBandText('trial_ended', 'music_manager')).toBe('Recommended for managers');
    expect(wallBandText('lapsed', null)).toBe('Recommended');
    expect(wallBandText('upgrade', 'music_manager')).toBe('Next step up');
  });
  it('offers a team moving up only the plans above its own', () => {
    expect(plansAbove('manager', WALL)).toEqual(['pro']);
    expect(plansAbove('solo', WALL)).toEqual(['solo_plus', 'manager', 'pro']);
    expect(plansAbove('pro', WALL)).toEqual([]);
    expect(plansAbove(null, WALL)).toEqual(WALL);
  });
});

describe('the button and the first charge', () => {
  it('says the amount, today and the next payment in naira', () => {
    expect(wallCharge({ tier: 'manager', interval: 'monthly', currency: 'NGN', introMonthsLeft: 0, now: NOW })).toEqual({
      button: 'Pay ₦15,000 for Pro',
      lead: '₦15,000 today, 18 Dec.',
      rest: 'Next payment 18 Jan 2027, then every month. Cancel any time.',
    });
    expect(wallCharge({ tier: 'manager', interval: 'annual', currency: 'NGN', introMonthsLeft: 0, now: NOW })?.rest).toBe(
      'Next payment 18 Dec 2027, then every year. Cancel any time.'
    );
  });
  it('tells a dollar payer it does not renew by itself', () => {
    expect(wallCharge({ tier: 'solo', interval: 'monthly', currency: 'USD', introMonthsLeft: 0, now: NOW })).toEqual({
      button: 'Pay $8 for Solo',
      lead: '$8 today, 18 Dec.',
      rest: 'Covers you to 18 Jan 2027. It will not renew by itself. We remind you first.',
    });
  });
  it('has nothing to say for a plan with no price', () => {
    expect(wallCharge({ tier: 'label', interval: 'monthly', currency: 'NGN', introMonthsLeft: 0, now: NOW })).toBeNull();
  });
  it('charges a team moving up the quoted difference and keeps its date', () => {
    const quote = { amount: 10_000, daysRemaining: 12, periodEndsAt: '2026-12-30T00:00:00Z' };
    expect(wallUpgradeCharge({ tier: 'pro', interval: 'monthly', currency: 'NGN', quote, now: NOW })).toEqual({
      button: 'Pay ₦10,000 and move to Pro Plus',
      lead: '₦10,000 today, 18 Dec,',
      rest: 'for the 12 days left. Then ₦40,000 on 30 Dec and every month. Cancel any time.',
    });
    expect(wallUpgradeCharge({ tier: 'pro', interval: 'monthly', currency: 'NGN', quote: { ...quote, amount: 0 }, now: NOW }).button).toBe(
      'Move to Pro Plus'
    );
  });
  it('names no amount when there is no quote', () => {
    const charge = wallUpgradeCharge({ tier: 'pro', interval: 'monthly', currency: 'NGN', quote: null, now: NOW });
    expect(charge.button).toBe('Move to Pro Plus');
    expect(`${charge.lead} ${charge.rest}`).not.toMatch(/[₦$]/);
    expect(wallUpgradeCharge({ tier: 'pro', interval: 'monthly', currency: 'USD', quote: { amount: 1, daysRemaining: 1, periodEndsAt: '2026-12-30' }, now: NOW }).button).toBe('Move to Pro Plus');
  });
  it('promises the refund only where asked', () => {
    expect(wallSmallPrint('NGN', true)).toBe('Card or bank transfer through Paystack. Not for you? Full refund within 30 days.');
    expect(wallSmallPrint('NGN', false)).toBe('Card or bank transfer through Paystack.');
    expect(wallSmallPrint('USD', false)).toBe('Pay by card.');
  });
});

describe('pickWallRelease', () => {
  const row = (id: string, release_date: string | null, created_at: string) => ({ id, title: id, release_date, created_at });
  it('picks the nearest day still to come', () => {
    const rows = [row('late', '2027-03-01', '2026-12-01'), row('soon', '2027-01-10', '2026-11-01'), row('past', '2026-10-01', '2026-12-10')];
    expect(pickWallRelease(rows, NOW)?.id).toBe('soon');
  });
  it('falls back to the newest drop when none has a day ahead', () => {
    const rows = [row('old', null, '2026-10-01'), row('new', '2026-11-01', '2026-12-10')];
    expect(pickWallRelease(rows, NOW)?.id).toBe('new');
    expect(pickWallRelease([], NOW)).toBeNull();
  });
});

describe('wallChoices: which plans, which period, how the tap is charged', () => {
  const base = { offered: WALL, planInterval: 'annual' as const, selectedInterval: 'monthly' as const };

  it('a paid team moving up sees only plans above, keeps its own period and is charged the difference', () => {
    expect(wallChoices({ ...base, situation: 'upgrade', currentTier: 'manager', isPlanChange: true })).toEqual({
      choices: ['pro'],
      moveUp: true,
      prorated: true,
      showPeriod: false,
      displayInterval: 'annual',
      payInterval: 'annual',
    });
  });
  it('a team moving up with no paid plan to change (for example Day Zero) pays full price at checkout', () => {
    const mode = wallChoices({ ...base, situation: 'upgrade', currentTier: 'manager', isPlanChange: false });
    expect(mode.prorated).toBe(false);
    expect(mode.showPeriod).toBe(true);
    expect(mode.payInterval).toBe('monthly');
    expect(mode.choices).toEqual(['pro']);
  });
  it('a team that resolves to the top plan still gets every plan and a button', () => {
    const mode = wallChoices({ ...base, situation: 'upgrade', currentTier: 'label', isPlanChange: false });
    expect(mode.moveUp).toBe(false);
    expect(mode.choices).toEqual(WALL);
    expect(mode.prorated).toBe(false);
  });
  it('leaves the period to the server when the wall could not read it, rather than guess monthly', () => {
    const mode = wallChoices({ ...base, planInterval: null, situation: 'upgrade', currentTier: 'manager', isPlanChange: true });
    expect(mode.payInterval).toBeNull();
    expect(mode.showPeriod).toBe(false);
  });
  it('every other situation offers all plans on the switch’s period', () => {
    for (const situation of ['first_plan', 'trial_ended', 'lapsed'] as const) {
      expect(wallChoices({ ...base, situation, currentTier: 'manager', isPlanChange: true })).toMatchObject({
        choices: WALL,
        moveUp: false,
        prorated: false,
        payInterval: 'monthly',
      });
    }
  });
});

describe('wallBandTier', () => {
  it('puts the band on the plan that opens picked, not the cheapest plan above', () => {
    // A Solo team at its artist limit is sent to Pro: Solo Plus still allows one artist.
    expect(wallBandTier('manager', ['solo_plus', 'manager', 'pro'], true)).toBe('manager');
  });
  it('falls back to the first plan above only when moving up and nothing suggested is on the list', () => {
    expect(wallBandTier(null, ['solo_plus', 'manager'], true)).toBe('solo_plus');
    expect(wallBandTier('label', ['solo_plus', 'manager'], true)).toBe('solo_plus');
    expect(wallBandTier(null, WALL, false)).toBeNull();
  });
});

describe('isWallFirstPlan', () => {
  const base = { isUpgradeIntent: false, isReadOnly: false, state: 'walled', serverIntroMonthsLeft: 1 };
  it('counts a never-paid walled team as a first plan, whatever currency it pays in', () => {
    // TeamWall zeroes the months for dollars; the server's own count is what this reads.
    expect(isWallFirstPlan(base)).toBe(true);
  });
  it('is not a first plan once the team has paid, is view-only, or came to move up', () => {
    expect(isWallFirstPlan({ ...base, serverIntroMonthsLeft: 0 })).toBe(false);
    expect(isWallFirstPlan({ ...base, serverIntroMonthsLeft: undefined })).toBe(false);
    expect(isWallFirstPlan({ ...base, isReadOnly: true })).toBe(false);
    expect(isWallFirstPlan({ ...base, isUpgradeIntent: true })).toBe(false);
    expect(isWallFirstPlan({ ...base, state: 'paid' })).toBe(false);
  });
});

describe('paidScreen (screen 8, #1683)', () => {
  const now = new Date('2026-12-22T10:00:00Z');
  const rollout = { id: 'rel 1', title: 'Lagos Love' };

  it('names the plan, the amount, the next payment and the rollout', () => {
    expect(paidScreen({ plan: 'manager', amountMinor: 1_500_000, nextPaymentAt: '2027-01-22T10:00:00Z', rollout, now })).toEqual({
      title: 'You are on Pro',
      line: 'We received ₦15,000. Next payment: 22 Jan 2027. Your receipt is in your email.',
      button: 'Open “Lagos Love”',
      href: '/home?release=rel%201',
    });
  });

  it('uses the on-screen name, not the code id', () => {
    expect(paidScreen({ plan: 'pro', amountMinor: null, nextPaymentAt: null, rollout: null, now }).title).toBe(
      `You are on ${PRICING_TIERS.pro.label}`
    );
  });

  it('leaves out what it does not know and opens Home without a rollout', () => {
    expect(paidScreen({ plan: 'legacy_thing', amountMinor: null, nextPaymentAt: null, rollout: null, now })).toEqual({
      title: 'Your plan is active',
      line: 'Your receipt is in your email.',
      button: 'Open Home',
      href: HOME_PATH,
    });
  });

  it('never states a zero or broken amount', () => {
    expect(paidScreen({ plan: 'solo', amountMinor: 0, nextPaymentAt: 'not a date', rollout: null, now }).line).toBe(
      'Your receipt is in your email.'
    );
  });

  it('shortens a long rollout title on the button', () => {
    const long = { id: 'x', title: 'A very very long song title that goes on' };
    expect(paidScreen({ plan: 'solo', amountMinor: null, nextPaymentAt: null, rollout: long, now }).button).toBe(
      `Open “${wallTitle(long.title)}”`
    );
  });
});

describe('the rollout kept for the paid screen', () => {
  it('reads back what was kept', () => {
    expect(readPaidRollout(keepPaidRollout({ id: 'a', title: 'Song' }))).toEqual({ id: 'a', title: 'Song' });
  });
  it('ignores anything broken', () => {
    expect(readPaidRollout(null)).toBeNull();
    expect(readPaidRollout('{oops')).toBeNull();
    expect(readPaidRollout(JSON.stringify({ id: '', title: 'x' }))).toBeNull();
    expect(readPaidRollout(JSON.stringify({ id: 'a' }))).toBeNull();
  });
});

describe('wallOffer: a team no plan on sale can hold (#1688)', () => {
  const usage = (artists: number | null, seats: number | null, activeReleases: number | null) => ({ artists, seats, activeReleases });
  const base = { offered: WALL, recommended: null, isUpgrade: false, currentTier: null, need: null };

  it('offers Label and suggests it, whichever limit the team is over', () => {
    for (const big of [usage(6, 4, 17), usage(6, 1, 1), usage(1, 11, 1), usage(1, 1, 9)]) {
      expect(wallOffer({ ...base, usage: big })).toEqual({ offered: [...WALL, 'label'], recommended: 'label' });
    }
  });
  it('changes nothing at the biggest plan’s exact limits, or when the counts could not be read', () => {
    for (const fits of [usage(5, 10, 8), usage(1, 1, 0), usage(null, null, null), null]) {
      expect(wallOffer({ ...base, recommended: 'pro', usage: fits })).toEqual({ offered: WALL, recommended: 'pro' });
    }
  });
  it('gives a Pro Plus team moving up Label, not the smaller plans', () => {
    const offer = wallOffer({ ...base, isUpgrade: true, currentTier: 'pro', need: 'artists', usage: usage(5, 4, 2) });
    expect(offer.recommended).toBe('label');
    const mode = wallChoices({ situation: 'upgrade', currentTier: 'pro', offered: offer.offered, isPlanChange: true, planInterval: 'monthly', selectedInterval: 'monthly' });
    expect(mode.choices).toEqual(['label']);
    expect(mode.moveUp).toBe(true);
  });
  it('leaves a team that already resolves to Label alone when a plan holds it', () => {
    expect(wallOffer({ ...base, isUpgrade: true, currentTier: 'label', usage: usage(1, 1, 1) })).toEqual({ offered: WALL, recommended: null });
  });
  it('offers nothing when checkout offers nothing', () => {
    expect(wallOffer({ ...base, offered: [], usage: usage(6, 4, 17) })).toEqual({ offered: [], recommended: null });
  });
});

describe('Label on the wall', () => {
  it('is a conversation: its own button, no price and no charge', () => {
    expect(wallTalk('label')).toEqual({
      button: 'Talk to us on WhatsApp',
      lead: 'Nothing to pay now.',
      rest: 'Tell us about your team and we agree a price with you.',
    });
    for (const tier of WALL) expect(wallTalk(tier)).toBeNull();
    expect(planRowPrice('label', 'monthly', 'NGN')).toBeNull();
  });
  it('says who it is for and what it holds', () => {
    expect(planRowWho('label')).toBe('A label with a full roster');
    expect(planTicks('label', 'monthly')).toEqual(['Unlimited artists and people', 'Unlimited drops at once', '2,000 AI credits a month']);
  });
  it('carries its own band', () => {
    expect(wallBandText('first_plan', 'music_manager', 'label')).toBe('Fits your team');
    expect(wallBandText('upgrade', 'music_manager', 'label')).toBe('Next step up');
  });
  it('is named when a Pro Plus team moves up', () => {
    expect(
      wallHeading({ situation: 'upgrade', now: NOW, need: 'artists', currentTier: 'pro', targetTier: 'label', usage: { artists: 5, seats: 4, activeReleases: 2 } })
    ).toEqual({ headline: 'You have used 5 of 5 artists.', line: 'Label has no limit on artists, people or drops.' });
  });
});
