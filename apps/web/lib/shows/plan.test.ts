import { describe, expect, it } from 'vitest';
import { changesPlan, decidePlanSync, dueAt, dueDay, factsFromDetails, planForDetails } from './plan';
import type { PlannedStep } from './playbook';

const step = (id: string, dueDate: string): PlannedStep => ({ id, title: id, dueDate });

describe('decidePlanSync', () => {
  it('adds every step to a new show', () => {
    const sync = decidePlanSync([], [step('a', '2026-12-01'), step('b', '2026-12-02')]);
    expect(sync.insert.map((s) => s.id)).toEqual(['a', 'b']);
    expect(sync.redate).toEqual([]);
    expect(sync.cancel).toEqual([]);
  });

  it('moves open tasks when the show moves, and leaves done ones alone', () => {
    const sync = decidePlanSync(
      [
        { taskId: 't1', stepId: 'a', status: 'done', dueDate: '2026-12-01' },
        { taskId: 't2', stepId: 'b', status: 'todo', dueDate: '2026-12-02' },
      ],
      [step('a', '2026-12-08'), step('b', '2026-12-09')]
    );
    expect(sync.insert).toEqual([]);
    expect(sync.redate).toEqual([{ taskId: 't2', dueDate: '2026-12-09' }]);
  });

  it('cancels open steps that no longer fit, never done ones', () => {
    const sync = decidePlanSync(
      [
        { taskId: 't1', stepId: 'gone', status: 'todo', dueDate: '2026-12-01' },
        { taskId: 't2', stepId: 'gone_done', status: 'done', dueDate: '2026-12-01' },
      ],
      []
    );
    expect(sync.cancel).toEqual(['t1']);
  });

  it('is idempotent: a synced plan needs nothing', () => {
    const planned = [step('a', '2026-12-01')];
    const sync = decidePlanSync([{ taskId: 't1', stepId: 'a', status: 'todo', dueDate: '2026-12-01' }], planned);
    expect(sync).toEqual({ insert: [], redate: [], cancel: [] });
  });
});

describe('planForDetails', () => {
  it('waits for a show day', () => {
    expect(planForDetails({ venue: 'Hard Rock' }, '2026-12-01')).toBeNull();
  });
  it('reads the facts from details', () => {
    const plan = planForDetails({ show_date: '2026-12-20', setup: 'track' }, '2026-11-01');
    expect(plan?.map((s) => s.id)).not.toContain('send_setlist');
  });
});

describe('factsFromDetails', () => {
  it('ignores an answer that is not the playbook\'s own', () => {
    expect(factsFromDetails({ room: 'club', crowd: 'aliens' })).toMatchObject({ room: 'club', crowd: null });
  });
});

describe('due dates', () => {
  it('round-trips a Lagos day', () => {
    expect(dueDay(dueAt('2026-12-20'))).toBe('2026-12-20');
    expect(dueDay('2026-12-19T23:30:00Z')).toBe('2026-12-20');
    expect(dueDay(null)).toBeNull();
  });
});

describe('changesPlan', () => {
  // Renaming a show saves its venue with it (#1787). Re-planning on that would
  // cancel overdue steps and undo days the team moved, for a corrected typo.
  it('leaves the plan alone when only the venue changed', () => {
    expect(changesPlan({ venue: 'Hard Rock' })).toBe(false);
  });

  it('plans again for a day or a fact, with or without a venue', () => {
    expect(changesPlan({ show_date: '2027-01-09', venue: 'Hard Rock' })).toBe(true);
    expect(changesPlan({ crowd: 'mixed' })).toBe(true);
    expect(changesPlan({ show_date: null })).toBe(true);
  });
});
