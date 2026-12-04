import { describe, expect, it } from 'vitest';
import {
  isTempId,
  makeTempId,
  pickFields,
  removeRow,
  restoreRow,
  revertFields,
  swapTempRow,
  takeRow,
} from './optimistic';
import { buildPendingTask, optimisticTaskFields, toIsoDueDate } from './optimistic-task';

type Row = { id: string; name: string };
const a: Row = { id: 'a', name: 'A' };
const b: Row = { id: 'b', name: 'B' };
const c: Row = { id: 'c', name: 'C' };

describe('temp ids', () => {
  it('are unique and recognisable', () => {
    const one = makeTempId('pending-task', 1);
    const two = makeTempId('pending-task', 1);
    expect(one).not.toBe(two);
    expect(isTempId(one, 'pending-task')).toBe(true);
    expect(isTempId('real-uuid', 'pending-task')).toBe(false);
  });
});

describe('swapTempRow', () => {
  it('puts the server row where the stand-in was', () => {
    const temp = { id: 'tmp', name: 'draft' };
    expect(swapTempRow([a, temp, b], 'tmp', c)).toEqual([a, c, b]);
  });

  it('drops the stand-in when a reload already brought the real row', () => {
    const temp = { id: 'tmp', name: 'draft' };
    expect(swapTempRow([c, temp, b], 'tmp', c)).toEqual([c, b]);
  });

  it('leaves a list alone once the stand-in is gone', () => {
    expect(swapTempRow([a, b], 'tmp', c)).toEqual([a, b]);
  });

  it('works on another key', () => {
    const list = [{ personId: 'tmp', label: 'x' }];
    expect(swapTempRow(list, 'tmp', { personId: 'p1', label: 'x' }, 'personId')).toEqual([
      { personId: 'p1', label: 'x' },
    ]);
  });
});

describe('takeRow and restoreRow', () => {
  it('puts a deleted row back at its old position', () => {
    const taken = takeRow([a, b, c], 'b');
    expect(taken.list).toEqual([a, c]);
    expect(taken.index).toBe(1);
    expect(restoreRow(taken.list, taken.removed!, taken.index)).toEqual([a, b, c]);
  });

  it('clamps the index when the list shrank meanwhile', () => {
    expect(restoreRow([a], c, 5)).toEqual([a, c]);
  });

  it('never doubles a row a reload already brought back', () => {
    expect(restoreRow([a, b], b, 0)).toEqual([a, b]);
  });

  it('reports nothing taken for a missing id', () => {
    expect(takeRow([a], 'z').removed).toBeNull();
    expect(removeRow([a, b], 'a')).toEqual([b]);
  });
});

describe('revertFields', () => {
  it('restores the fields the failed edit wrote', () => {
    const previous = { title: 'Old', dueDate: null as string | null };
    const applied = { title: 'New' };
    const current = { title: 'New', dueDate: null as string | null };
    expect(revertFields(current, pickFields(previous, applied), applied)).toEqual({ title: 'Old', dueDate: null });
  });

  it('keeps a newer edit of the same field', () => {
    const current = { title: 'Newest' };
    expect(revertFields(current, { title: 'Old' }, { title: 'New' })).toBe(current);
  });

  it('only touches the failed edit fields, not a second edit still in flight', () => {
    // Edit one renamed, edit two moved the date; edit one fails.
    const current = { title: 'New', dueDate: '2026-12-10' };
    expect(revertFields(current, { title: 'Old' }, { title: 'New' })).toEqual({
      title: 'Old',
      dueDate: '2026-12-10',
    });
  });

  it('compares objects by content', () => {
    const current = { assignee: { userId: 'u1', name: 'Ada' } as { userId: string; name: string } | null };
    const reverted = revertFields(current, { assignee: null }, { assignee: { userId: 'u1', name: 'Ada' } });
    expect(reverted.assignee).toBeNull();
  });
});

describe('optimisticTaskFields', () => {
  const members = [{ userId: 'u1', name: 'Ada' }] as never[];

  it('maps only the fields in the patch', () => {
    expect(optimisticTaskFields({ title: 'Mix' }, members)).toEqual({ title: 'Mix' });
  });

  it('fills the assignee from the team list, or clears it', () => {
    expect(optimisticTaskFields({ assignedToUserId: 'u1' }, members)).toEqual({
      assignedToUserId: 'u1',
      assignee: { userId: 'u1', name: 'Ada' },
    });
    expect(optimisticTaskFields({ assignedToUserId: null }, members)).toEqual({
      assignedToUserId: null,
      assignee: null,
    });
  });

  it('stores a due date the way the server does', () => {
    expect(optimisticTaskFields({ dueDate: '2026-12-10' }, members).dueDate).toBe('2026-12-10T00:00:00.000Z');
    expect(toIsoDueDate('not a date')).toBeNull();
    expect(optimisticTaskFields({ dueDate: null }, members)).toEqual({ dueDate: null });
  });

  it('carries phase and plan key', () => {
    expect(optimisticTaskFields({ phase: null, planKey: true }, members)).toEqual({ phase: null, planKey: true });
  });
});

describe('buildPendingTask', () => {
  it('is a disabled, pending stand-in row', () => {
    const row = buildPendingTask({
      id: 'pending-task-1',
      title: 'Brief the designer',
      releaseId: 'r1',
      createdBy: 'u1',
      nowIso: '2026-12-04T00:00:00.000Z',
    });
    expect(row.pendingSync).toBe(true);
    expect(row.status).toBe('todo');
    expect(row.releaseId).toBe('r1');
    expect(row.dueDate).toBeNull();
  });
});
