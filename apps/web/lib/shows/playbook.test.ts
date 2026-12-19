import { describe, expect, it } from 'vitest';
import {
  PREP_STEPS,
  SHOW_CAREER_STAGES,
  SHOW_CROWDS,
  SHOW_ROOMS,
  SHOW_SETUPS,
  SHOW_SLOTS,
  SHOW_STYLES,
  SHOW_TIPS,
  buildPrepPlan,
  fits,
  songsForSlot,
  tipForWeek,
  tipsFor,
  type ShowFacts,
} from './playbook';

const SHOW = '2026-12-20';

describe('fits', () => {
  it('lets an unknown fact through', () => {
    expect(fits({ setup: ['dj'] }, {})).toBe(true);
  });
  it('rules out a known fact that is not listed', () => {
    expect(fits({ setup: ['dj'] }, { setup: 'band' })).toBe(false);
  });
});

describe('buildPrepPlan', () => {
  it('dates steps back from the show, in order', () => {
    const plan = buildPrepPlan({ setup: 'dj' }, SHOW, '2026-11-01');
    expect(plan[0]).toEqual({ id: 'pick_set', title: expect.any(String), dueDate: '2026-11-29' });
    const dates = plan.map((s) => s.dueDate);
    expect([...dates].sort()).toEqual(dates);
    expect(plan.at(-1)?.dueDate).toBe(SHOW);
  });

  it('leaves out band-only steps for a backing track', () => {
    const ids = buildPrepPlan({ setup: 'track' }, SHOW, '2026-11-01').map((s) => s.id);
    expect(ids).toContain('send_files');
    expect(ids).not.toContain('send_setlist');
    expect(ids).not.toContain('hand_signals');
  });

  it('never posts a private event', () => {
    const ids = buildPrepPlan({ room: 'private' }, SHOW, '2026-11-01').map((s) => s.id);
    expect(ids).not.toContain('post_before');
  });

  it('never starts with overdue steps on a short runway', () => {
    const today = '2026-12-17';
    const plan = buildPrepPlan({}, SHOW, today);
    expect(plan.every((s) => s.dueDate >= today)).toBe(true);
    const ids = plan.map((s) => s.id);
    expect(ids).toContain('pick_set');
    expect(ids).not.toContain('rehearse_songs');
  });

  it('returns nothing for a show that is over', () => {
    expect(buildPrepPlan({}, SHOW, '2026-12-21')).toEqual([]);
  });

  it('holds for every combination of facts', () => {
    const today = '2026-12-10';
    for (const setup of [...SHOW_SETUPS, null]) {
      for (const room of [...SHOW_ROOMS, null]) {
        const plan = buildPrepPlan({ setup, room }, SHOW, today);
        expect(plan.length).toBeGreaterThan(0);
        expect(plan.every((s) => s.dueDate >= today && s.dueDate <= SHOW)).toBe(true);
        expect(new Set(plan.map((s) => s.id)).size).toBe(plan.length);
      }
    }
  });
});

describe('songsForSlot', () => {
  it('matches the playbook figures', () => {
    expect(songsForSlot(30)).toBe(7);
    expect(songsForSlot(45)).toBe(11);
    expect(songsForSlot(0)).toBe(0);
  });
});

describe('tips', () => {
  it('puts the most specific tip first', () => {
    const tips = tipsFor({ crowd: 'strangers' });
    expect(tips[0].id).toBe('strangers_hook');
  });

  it('every combination of facts gets at least one tip, and tipForWeek rotates', () => {
    for (const stage of SHOW_CAREER_STAGES)
      for (const style of SHOW_STYLES)
        for (const crowd of SHOW_CROWDS)
          for (const slot of SHOW_SLOTS) {
            const facts: ShowFacts = { stage, style, crowd, slot };
            expect(tipsFor(facts).length).toBeGreaterThan(0);
            expect(tipForWeek(facts, 0)?.id).not.toBe(undefined);
          }
    const facts: ShowFacts = { crowd: 'strangers' };
    expect(tipForWeek(facts, 0)?.id).not.toBe(tipForWeek(facts, 1)?.id);
  });
});

describe('house copy', () => {
  it('has no em dashes and unique ids', () => {
    for (const item of [...PREP_STEPS.map((s) => s.title), ...SHOW_TIPS.map((t) => t.text)]) {
      expect(item).not.toMatch(/\u2014/);
    }
    expect(new Set(PREP_STEPS.map((s) => s.id)).size).toBe(PREP_STEPS.length);
    expect(new Set(SHOW_TIPS.map((t) => t.id)).size).toBe(SHOW_TIPS.length);
  });
});
