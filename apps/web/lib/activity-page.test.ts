import { describe, expect, it } from 'vitest';
import {
  activityPagePath,
  activityStep,
  activityStepList,
  parseActivityPageId,
  resolveActivityReturn,
} from './activity-page';

describe('activity page path', () => {
  it('round-trips an id', () => {
    const id = '7b1c2d3e-0000-4000-8000-123456789abc';
    expect(parseActivityPageId(activityPagePath(id))).toBe(id);
  });

  it('ignores other paths and nested segments', () => {
    expect(parseActivityPageId('/dashboard')).toBeNull();
    expect(parseActivityPageId('/dashboard/activities/')).toBeNull();
    expect(parseActivityPageId('/dashboard/activities/a/b')).toBeNull();
    expect(parseActivityPageId('/dashboard/activitiesx/abc')).toBeNull();
    expect(parseActivityPageId(null)).toBeNull();
  });

  it('accepts a trailing slash and refuses odd characters', () => {
    expect(parseActivityPageId('/dashboard/activities/abc-1/')).toBe('abc-1');
    expect(parseActivityPageId('/dashboard/activities/%3Cscript%3E')).toBeNull();
    expect(parseActivityPageId('/dashboard/activities/%E0%A4%A')).toBeNull();
  });
});

describe('resolveActivityReturn', () => {
  it('goes back to the remembered in-app page', () => {
    expect(resolveActivityReturn({ remembered: '/dashboard?release=r1', releaseId: 'r2' })).toBe('/dashboard?release=r1');
  });

  it('never goes back to another activity page', () => {
    expect(resolveActivityReturn({ remembered: '/dashboard/activities/t2?x=1', releaseId: 'r1' })).toBe(
      '/dashboard?release=r1'
    );
  });

  it('refuses a remembered value that leaves the site', () => {
    expect(resolveActivityReturn({ remembered: '//evil.test', releaseId: null })).toBe('/dashboard');
    expect(resolveActivityReturn({ remembered: '/\\evil.test', releaseId: null })).toBe('/dashboard');
    expect(resolveActivityReturn({ remembered: 'https://evil.test', releaseId: null })).toBe('/dashboard');
  });

  it('falls back to the rollout, then Home', () => {
    expect(resolveActivityReturn({ remembered: null, releaseId: 'r 1' })).toBe('/dashboard?release=r%201');
    expect(resolveActivityReturn({ remembered: null, releaseId: null })).toBe('/dashboard');
  });
});

function task(id: string, over: Partial<{ releaseId: string | null; dueDate: string | null; position: number; createdAt: string }> = {}) {
  return {
    id,
    releaseId: 'r1',
    dueDate: null as string | null,
    position: 0,
    createdAt: '2026-01-01T00:00:00Z',
    ...over,
  };
}

describe('activityStepList', () => {
  it('keeps only the open activity\'s rollout, in date order with undated last', () => {
    const tasks = [
      task('undated', { position: 0 }),
      task('late', { dueDate: '2026-03-10' }),
      task('other', { releaseId: 'r2', dueDate: '2026-01-01' }),
      task('early', { dueDate: '2026-03-01T15:00:00Z' }),
    ];
    expect(activityStepList(tasks, { id: 'late', releaseId: 'r1' }).map((t) => t.id)).toEqual(['early', 'late', 'undated']);
  });

  it('breaks a same-day tie by plan position, then creation', () => {
    const tasks = [
      task('b', { dueDate: '2026-03-01', position: 2 }),
      task('a', { dueDate: '2026-03-01', position: 1 }),
      task('c', { dueDate: '2026-03-01', position: 2, createdAt: '2026-02-01T00:00:00Z' }),
    ];
    expect(activityStepList(tasks, { id: 'a', releaseId: 'r1' }).map((t) => t.id)).toEqual(['a', 'b', 'c']);
  });

  it('is empty outside a rollout or when the activity is missing', () => {
    expect(activityStepList([task('a')], { id: 'a', releaseId: null })).toEqual([]);
    expect(activityStepList([task('a')], { id: 'zz', releaseId: 'r1' })).toEqual([]);
  });
});

describe('activityStep', () => {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('reports the place and both neighbours', () => {
    expect(activityStep(list, 'b')).toEqual({ position: 2, total: 3, previousId: 'a', nextId: 'c' });
  });

  it('has no neighbour past either end', () => {
    expect(activityStep(list, 'a')).toEqual({ position: 1, total: 3, previousId: null, nextId: 'b' });
    expect(activityStep(list, 'c')).toEqual({ position: 3, total: 3, previousId: 'b', nextId: null });
  });

  it('is null for a list of one or a missing id', () => {
    expect(activityStep([{ id: 'a' }], 'a')).toBeNull();
    expect(activityStep(list, 'zz')).toBeNull();
  });
});
