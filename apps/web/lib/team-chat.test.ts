import { describe, expect, it } from 'vitest';
import {
  TEAM_CHAT_HISTORY_LIMIT,
  buildTeamChatHistory,
  canDecideChange,
  canDeleteTeamChatMessage,
  canEditTeamChatMessage,
  changeFootLine,
  mergeTeamChatMessages,
  countTeamChatUnread,
  mentionsUrgAns,
  parseTeamChatRoom,
  teamChatBriefLine,
  teamChatPath,
  teamChatPreview,
  orderTeamChatRooms,
  teamChatRoomKey,
  teamChatTopic,
  withUrgAnsTag,
  type TeamChatRowLike,
} from './team-chat';

const R = '11111111-2222-4333-8444-555555555555';
const TOBI = 'aaaaaaaa-0000-4000-8000-000000000001';
const KEMI = 'aaaaaaaa-0000-4000-8000-000000000002';

function row(over: Partial<TeamChatRowLike> & { id: string }): TeamChatRowLike {
  return {
    author_kind: 'person',
    user_id: TOBI,
    kind: 'text',
    content: 'hello',
    change: null,
    change_status: null,
    asked_by: null,
    created_at: '2026-12-03T10:00:00.000Z',
    deleted_at: null,
    ...over,
  };
}

const names = (id: string) => (id === TOBI ? 'Tobi' : id === KEMI ? 'Kemi' : 'Someone');

describe('rooms', () => {
  it('accepts a known kind with a uuid, lower-cased', () => {
    expect(parseTeamChatRoom('rollout', R.toUpperCase())).toEqual({ kind: 'rollout', id: R });
    expect(parseTeamChatRoom('project', R)).toEqual({ kind: 'project', id: R });
  });

  it('refuses an unknown kind or a non-uuid id', () => {
    expect(parseTeamChatRoom('task', R)).toBeNull();
    expect(parseTeamChatRoom('rollout', 'abc')).toBeNull();
    expect(parseTeamChatRoom('rollout', null)).toBeNull();
  });

  it('names the read key and the live topic from the room', () => {
    const room = { kind: 'rollout' as const, id: R };
    expect(teamChatRoomKey(room)).toBe(`rollout:${R}`);
    expect(teamChatTopic(room)).toBe(`team-chat:rollout:${R}`);
  });

  it('links a rollout to its chat and a project to its page with the chat open', () => {
    expect(teamChatPath({ kind: 'rollout', id: R })).toBe(`/dashboard?release=${R}&chat=1`);
    expect(teamChatPath({ kind: 'project', id: R }, 'artist-1')).toBe(`/dashboard/artist-1/projects/${R}?chat=1`);
    expect(teamChatPath({ kind: 'project', id: R })).toBe('/dashboard/artists');
  });
});

describe('asking UrgAns', () => {
  it('sees @AI in any case, as a whole word, and the old @UrgAns too', () => {
    expect(mentionsUrgAns('@AI move it')).toBe(true);
    expect(mentionsUrgAns('hey @ai, move it')).toBe(true);
    expect(mentionsUrgAns('can you (@URGANS) help')).toBe(true);
  });

  it('does not see it inside an email, a longer word or a name', () => {
    expect(mentionsUrgAns('mail team@ai.app')).toBe(false);
    expect(mentionsUrgAns('@Aisha can you check')).toBe(false);
    expect(mentionsUrgAns('@UrgAnsBot do it')).toBe(false);
    expect(mentionsUrgAns('AI without the at')).toBe(false);
  });

  it('the Ask AI button adds the tag once', () => {
    expect(withUrgAnsTag('move cover art to Friday')).toBe('@AI move cover art to Friday');
    expect(withUrgAnsTag('@urgans move it')).toBe('@urgans move it');
    expect(withUrgAnsTag('   ')).toBe('');
  });
});

describe('what UrgAns reads', () => {
  it('reads oldest first, names each person, and keeps its own lines as its own', () => {
    const history = buildTeamChatHistory(
      [
        row({ id: 'b', author_kind: 'urgans', user_id: null, content: 'Here is the change.', created_at: '2026-12-03T10:02:00Z' }),
        row({ id: 'a', user_id: KEMI, content: 'Friday ok?', created_at: '2026-12-03T10:00:00Z' }),
        row({ id: 'c', content: '@UrgAns move it', created_at: '2026-12-03T10:01:00Z' }),
      ],
      names
    );
    expect(history.map((m) => [m.role, m.content])).toEqual([
      ['user', 'Kemi: Friday ok?'],
      ['user', 'Tobi: @UrgAns move it'],
      ['assistant', 'Here is the change.'],
    ]);
  });

  it('leaves out deleted and empty messages', () => {
    const history = buildTeamChatHistory(
      [row({ id: 'a', deleted_at: '2026-12-03T11:00:00Z' }), row({ id: 'b', content: '   ' }), row({ id: 'c', content: 'kept' })],
      names
    );
    expect(history.map((m) => m.id)).toEqual(['c']);
  });

  it('tells a change card as one line with who it was offered to and what happened', () => {
    const [line] = buildTeamChatHistory(
      [row({ id: 'x', kind: 'change', author_kind: 'urgans', user_id: null, change: { title: 'Move Cover art' }, change_status: 'declined', asked_by: TOBI })],
      names
    );
    expect(line.role).toBe('assistant');
    expect(line.content).toBe('[I offered Tobi: Move Cover art. Status: turned down.]');
  });

  it('reads only the last 30 messages', () => {
    const rows = Array.from({ length: 45 }, (_, i) =>
      row({ id: `m${String(i).padStart(2, '0')}`, content: `msg ${i}`, created_at: new Date(Date.UTC(2026, 11, 3, 10, i)).toISOString() })
    );
    const history = buildTeamChatHistory(rows, names);
    expect(history).toHaveLength(TEAM_CHAT_HISTORY_LIMIT);
    expect(history[0].content).toBe('Tobi: msg 15');
    expect(history.at(-1)?.content).toBe('Tobi: msg 44');
  });
});

describe('who decides a change', () => {
  const change = row({ id: 'x', kind: 'change', author_kind: 'urgans', user_id: null, change_status: 'pending', asked_by: TOBI });

  it('the person who asked, while it waits', () => {
    expect(canDecideChange(change, TOBI)).toBe(true);
  });

  it('nobody else, not even the manager or owner', () => {
    expect(canDecideChange(change, KEMI)).toBe(false);
    expect(canDecideChange(change, '')).toBe(false);
  });

  it('nobody once it is decided', () => {
    for (const status of ['confirmed', 'declined', 'failed'] as const) {
      expect(canDecideChange({ ...change, change_status: status }, TOBI)).toBe(false);
    }
  });

  it('never a plain message', () => {
    expect(canDecideChange(row({ id: 'y', asked_by: TOBI, change_status: 'pending' }), TOBI)).toBe(false);
  });
});

describe('editing and deleting', () => {
  const mine = row({ id: 'a', user_id: TOBI });

  it('you edit and delete your own words', () => {
    expect(canEditTeamChatMessage(mine, TOBI)).toBe(true);
    expect(canDeleteTeamChatMessage(mine, { userId: TOBI, isTeamOwner: false })).toBe(true);
  });

  it('you cannot edit or delete someone else, or UrgAns', () => {
    expect(canEditTeamChatMessage(mine, KEMI)).toBe(false);
    expect(canDeleteTeamChatMessage(mine, { userId: KEMI, isTeamOwner: false })).toBe(false);
    const bot = row({ id: 'b', author_kind: 'urgans', user_id: null });
    expect(canEditTeamChatMessage(bot, TOBI)).toBe(false);
  });

  it('the owner can delete any message but edit only their own', () => {
    const bot = row({ id: 'b', author_kind: 'urgans', user_id: null });
    expect(canDeleteTeamChatMessage(mine, { userId: KEMI, isTeamOwner: true })).toBe(true);
    expect(canDeleteTeamChatMessage(bot, { userId: KEMI, isTeamOwner: true })).toBe(true);
    expect(canEditTeamChatMessage(mine, KEMI)).toBe(false);
  });

  it('nothing on a deleted message', () => {
    const gone = { ...mine, deleted_at: '2026-12-03T11:00:00Z' };
    expect(canEditTeamChatMessage(gone, TOBI)).toBe(false);
    expect(canDeleteTeamChatMessage(gone, { userId: TOBI, isTeamOwner: true })).toBe(false);
  });
});

describe('unread', () => {
  const rows = [
    row({ id: 'a', user_id: KEMI, created_at: '2026-12-03T10:00:00Z' }),
    row({ id: 'b', user_id: TOBI, created_at: '2026-12-03T10:05:00Z' }),
    row({ id: 'c', author_kind: 'urgans', user_id: null, created_at: '2026-12-03T10:06:00Z' }),
    row({ id: 'd', user_id: KEMI, created_at: '2026-12-03T10:07:00Z', deleted_at: '2026-12-03T10:08:00Z' }),
  ];

  it('counts messages from others after the last read, UrgAns included', () => {
    expect(countTeamChatUnread(rows, { userId: TOBI, lastReadAt: '2026-12-03T10:01:00Z' })).toBe(1);
  });

  it('never counts your own or deleted messages', () => {
    expect(countTeamChatUnread(rows, { userId: TOBI, lastReadAt: null })).toBe(2);
  });

  it('is zero once you have read past everything', () => {
    expect(countTeamChatUnread(rows, { userId: KEMI, lastReadAt: '2026-12-03T12:00:00Z' })).toBe(0);
  });
});

describe('the morning brief line', () => {
  it('says nothing when nothing is new', () => {
    expect(teamChatBriefLine([{ title: 'Lagos Rain', unread: 0 }])).toBeNull();
    expect(teamChatBriefLine([])).toBeNull();
  });

  it('names one chat', () => {
    expect(teamChatBriefLine([{ title: 'Lagos Rain', unread: 1 }])).toBe('1 new message in Lagos Rain.');
  });

  it('names two, the busiest first', () => {
    expect(
      teamChatBriefLine([
        { title: 'Sunday Sessions EP', unread: 1 },
        { title: 'Lagos Rain', unread: 3 },
      ])
    ).toBe('3 new messages in Lagos Rain and 1 in Sunday Sessions EP.');
  });

  it('folds the rest into a count', () => {
    expect(
      teamChatBriefLine([
        { title: 'A', unread: 5 },
        { title: 'B', unread: 2 },
        { title: 'C', unread: 1 },
        { title: 'D', unread: 1 },
      ])
    ).toBe('5 new messages in A, 2 in B and more in 2 other chats.');
  });
});

describe('the screen list', () => {
  const msg = (id: string, createdAt: string, content = 'x') =>
    ({
      id, authorKind: 'person', userId: TOBI, authorName: 'Tobi', authorInitials: 'T', answeringName: null, kind: 'text',
      content, change: null, changeStatus: null, askedBy: null, askedByName: null, createdAt, editedAt: null, deleted: false, isOwn: true,
    }) as const;

  it('keeps earlier pages, takes the newest copy of each message, oldest first', () => {
    const merged = mergeTeamChatMessages(
      [msg('a', '2026-12-03T09:00:00Z'), msg('b', '2026-12-03T10:00:00Z', 'old')],
      [msg('c', '2026-12-03T11:00:00Z'), msg('b', '2026-12-03T10:00:00Z', 'edited')]
    );
    expect(merged.map((m) => [m.id, m.content])).toEqual([['a', 'x'], ['b', 'edited'], ['c', 'x']]);
  });
});

describe('the change card foot', () => {
  it('tells others who it waits for, and the asker that it waits for them', () => {
    const card = { changeStatus: 'pending' as const, askedBy: TOBI, askedByName: 'Tobi' };
    expect(changeFootLine(card, KEMI)).toBe('Waiting for Tobi to say yes.');
    expect(changeFootLine(card, TOBI)).toBe('Waiting for your yes.');
  });

  it('says what happened once decided', () => {
    expect(changeFootLine({ changeStatus: 'confirmed', askedBy: TOBI, askedByName: 'Tobi' }, KEMI)).toBe('Tobi said yes. Done in the plan.');
    expect(changeFootLine({ changeStatus: 'declined', askedBy: TOBI, askedByName: 'Tobi' }, TOBI)).toBe('You said not now.');
    expect(changeFootLine({ changeStatus: 'failed', askedBy: TOBI, askedByName: 'Tobi' }, KEMI)).toBe('This change could not be made.');
  });
});

describe('teamChatPreview', () => {
  const me = 'user-1';
  it('names who said it, You for your own, AI for the AI', () => {
    expect(teamChatPreview({ author_kind: 'person', user_id: 'user-2', kind: 'text', content: 'Mix is back.' }, { userId: me, authorName: 'Tobi' })).toBe('Tobi: Mix is back.');
    expect(teamChatPreview({ author_kind: 'person', user_id: me, kind: 'text', content: 'On it' }, { userId: me, authorName: 'Kemi' })).toBe('You: On it');
    expect(teamChatPreview({ author_kind: 'urgans', user_id: null, kind: 'text', content: 'Three things left.' }, { userId: me, authorName: null })).toBe('AI: Three things left.');
  });
  it('reads a change card as the AI offering one', () => {
    expect(teamChatPreview({ author_kind: 'urgans', user_id: null, kind: 'change', content: '' }, { userId: me, authorName: null })).toBe('AI offered a change to the plan.');
  });
  it('folds lines and cuts long messages', () => {
    const long = teamChatPreview({ author_kind: 'person', user_id: 'user-2', kind: 'text', content: `line one\n\nline two ${'word '.repeat(40)}` }, { userId: me, authorName: 'Tobi' });
    expect(long.startsWith('Tobi: line one line two')).toBe(true);
    expect(long.length).toBeLessThanOrEqual(90);
    expect(long.endsWith('…')).toBe(true);
  });
  it('falls back when the name is unknown', () => {
    expect(teamChatPreview({ author_kind: 'person', user_id: 'user-9', kind: 'text', content: 'Hi' }, { userId: me, authorName: null })).toBe('Someone: Hi');
  });
});

describe('orderTeamChatRooms', () => {
  const a = { kind: 'rollout' as const, id: 'a' };
  const b = { kind: 'project' as const, id: 'b' };
  const c = { kind: 'rollout' as const, id: 'c' };
  const d = { kind: 'rollout' as const, id: 'd' };
  it('puts the newest talk first and quiet chats after, in their own order', () => {
    const summaries = {
      'project:b': { unread: 0, last: { text: 'x', at: '2026-12-01T10:00:00Z' } },
      'rollout:d': { unread: 2, last: { text: 'y', at: '2026-12-03T10:00:00Z' } },
    };
    expect(orderTeamChatRooms([a, b, c, d], summaries).map((room) => room.id)).toEqual(['d', 'b', 'a', 'c']);
  });
  it('keeps the order when nothing has been said', () => {
    expect(orderTeamChatRooms([c, a], {}).map((room) => room.id)).toEqual(['c', 'a']);
  });
});
