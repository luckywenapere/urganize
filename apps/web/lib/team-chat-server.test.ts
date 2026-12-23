import { describe, expect, it } from 'vitest';
import { storedChangeAction, toTeamChatMessages, type TeamChatRow } from './team-chat-server';

const TOBI = 'aaaaaaaa-0000-4000-8000-000000000001';

function row(over: Partial<TeamChatRow> & { id: string }): TeamChatRow {
  return {
    release_id: '11111111-2222-4333-8444-555555555555',
    record_id: null,
    author_kind: 'person',
    user_id: TOBI,
    answering_user_id: null,
    kind: 'text',
    content: 'hello',
    change: null,
    change_status: null,
    asked_by: null,
    created_at: '2026-12-03T10:00:00.000Z',
    edited_at: null,
    deleted_at: null,
    ...over,
  };
}

const names = new Map([[TOBI, 'Tobi Ade']]);

describe('what the chat screen gets', () => {
  it('never sends the stored action to the screen', () => {
    const [message] = toTeamChatMessages(
      [
        row({
          id: 'c',
          author_kind: 'urgans',
          user_id: null,
          kind: 'change',
          content: '',
          change: { toolName: 'delete_release', args: { id: 'x' }, title: 'Move Cover art', confirmLabel: 'Move it' },
          change_status: 'pending',
          asked_by: TOBI,
        }),
      ],
      names,
      TOBI
    );
    expect(message.change).toEqual({ title: 'Move Cover art', detail: null, confirmLabel: 'Move it', cancelLabel: null });
    expect(JSON.stringify(message)).not.toContain('delete_release');
    expect(message.askedByName).toBe('Tobi Ade');
    expect(message.authorName).toBe('Chappi');
  });

  it('keeps a deleted message in place with no words', () => {
    const [message] = toTeamChatMessages([row({ id: 'a', deleted_at: '2026-12-03T11:00:00Z' })], names, TOBI);
    expect(message.deleted).toBe(true);
    expect(message.content).toBe('');
    expect(message.isOwn).toBe(true);
    expect(message.authorInitials).toBe('TA');
  });
});

describe('the stored action', () => {
  it('reads the tool and its arguments from a change card', () => {
    expect(storedChangeAction(row({ id: 'c', change: { toolName: 'move_task', args: { taskId: 't' } } }))).toEqual({
      toolName: 'move_task',
      args: { taskId: 't' },
    });
  });

  it('is nothing on a plain message or a malformed card', () => {
    expect(storedChangeAction(row({ id: 'a' }))).toBeNull();
    expect(storedChangeAction(row({ id: 'b', change: { toolName: '' } }))).toBeNull();
    expect(storedChangeAction(row({ id: 'c', change: { toolName: 'x', args: [1] } }))).toEqual({ toolName: 'x', args: {} });
  });
});
