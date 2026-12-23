import { describe, expect, it } from 'vitest';
import type { PathStep } from './rollout-path';
import { newlyDoneSteps, pathStepKey, plansMade, whoActed, whoMadePlan } from './rollout-path-events';

const setup = (key: 'date' | 'plan' | 'invite' | 'first', state: 'done' | 'now' | 'later' | 'skipped'): PathStep => ({ kind: 'setup', key, state });
const act = (taskId: string, state: 'done' | 'now' | 'later'): PathStep => ({ kind: 'activity', taskId, title: taskId, dueDate: '2027-01-07', state, late: false });

describe('pathStepKey', () => {
  it('names setup steps by their key and activities by their id', () => {
    expect(pathStepKey(setup('date', 'now'))).toBe('setup:date');
    expect(pathStepKey(act('t1', 'now'))).toBe('task:t1');
  });
});

describe('newlyDoneSteps', () => {
  it('finds steps that were open and are now done, on the same drop', () => {
    const before = { releaseId: 'sun', steps: [setup('date', 'done'), setup('plan', 'now'), setup('invite', 'later')] };
    const after = { releaseId: 'sun', steps: [setup('date', 'done'), setup('plan', 'done'), setup('invite', 'now')] };
    expect(newlyDoneSteps(before, after)).toEqual([setup('plan', 'done')]);
  });

  it('counts the first-visit tick that ends the first visit', () => {
    const before = { releaseId: 'sun', steps: [setup('date', 'done'), setup('plan', 'done'), setup('invite', 'done'), setup('first', 'now')] };
    // The first visit is over: the week's view has the finished activity.
    const after = { releaseId: 'sun', steps: [act('t1', 'done'), act('t2', 'now')] };
    expect(newlyDoneSteps(before, after)).toEqual([setup('first', 'done')]);
  });

  it('ignores a switch to another drop, a first look and steps already done', () => {
    const steps = [act('t1', 'done'), act('t2', 'now')];
    expect(newlyDoneSteps(null, { releaseId: 'sun', steps })).toEqual([]);
    expect(newlyDoneSteps({ releaseId: 'other', steps: [act('t1', 'now')] }, { releaseId: 'sun', steps })).toEqual([]);
    expect(newlyDoneSteps({ releaseId: 'sun', steps }, { releaseId: 'sun', steps })).toEqual([]);
  });

  it('counts an activity ticked from the week', () => {
    const before = { releaseId: 'sun', steps: [act('t1', 'done'), act('t2', 'now')] };
    const after = { releaseId: 'sun', steps: [act('t1', 'done'), act('t2', 'done')] };
    expect(newlyDoneSteps(before, after)).toEqual([act('t2', 'done')]);
  });
});

describe('newlyDoneSteps and the week invite', () => {
  const before = { releaseId: 'sun', steps: [act('t1', 'done'), setup('invite', 'now')] };
  const after = { releaseId: 'sun', steps: [act('t1', 'done')] };

  it('counts the invite when it leaves the week because it was sent', () => {
    expect(newlyDoneSteps(before, after)).toEqual([setup('invite', 'done')]);
  });

  it('does not count it when Not now hid it', () => {
    expect(newlyDoneSteps(before, after, true)).toEqual([]);
  });
});

describe('whoActed', () => {
  const now = 100_000;
  it('says tap when the path was used just now', () => {
    expect(whoActed({ tap: now - 3_000, typed: now - 9_000, voice: null }, now)).toBe('tap');
  });

  it('lets the most recent action win, so a say-it after a tap is typed', () => {
    expect(whoActed({ tap: now - 3_000, typed: now - 1_000, voice: null }, now)).toBe('typed');
    expect(whoActed({ tap: now - 3_000, typed: now - 2_000, voice: now - 1_000 }, now)).toBe('voice');
  });

  it('says typed or voice when the assistant acted lately', () => {
    expect(whoActed({ tap: null, typed: now - 20_000, voice: null }, now)).toBe('typed');
    expect(whoActed({ tap: null, typed: now - 50_000, voice: now - 5_000 }, now)).toBe('voice');
  });

  it('says elsewhere when nothing here did it', () => {
    expect(whoActed({ tap: now - 60_000, typed: now - 200_000, voice: null }, now)).toBe('elsewhere');
    expect(whoActed({ tap: null, typed: null, voice: null }, now)).toBe('elsewhere');
  });
});

describe('a plan started from the path', () => {
  const started = new Map([['sun', 10_000], ['rain', 20_000]]);

  it('is made once its drop has any activity, whichever drop Home shows', () => {
    expect(plansMade(started, [])).toEqual([]);
    expect(plansMade(started, [{ releaseId: 'other' }, { releaseId: null }])).toEqual([]);
    expect(plansMade(started, [{ releaseId: 'rain' }, { releaseId: 'rain' }])).toEqual(['rain']);
  });

  it('is a tap however long the questions and the build took', () => {
    expect(whoMadePlan({ tap: null, typed: null, voice: null }, 10_000, 900_000)).toBe('tap');
    expect(whoMadePlan({ tap: null, typed: 5_000, voice: null }, 10_000, 20_000)).toBe('tap');
  });

  it('is the assistant when it acted after the planner was opened', () => {
    expect(whoMadePlan({ tap: null, typed: 890_000, voice: null }, 10_000, 900_000)).toBe('typed');
    expect(whoMadePlan({ tap: null, typed: null, voice: 890_000 }, 10_000, 900_000)).toBe('voice');
  });
});
