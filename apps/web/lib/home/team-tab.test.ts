import { describe, expect, it } from 'vitest';
import { TEAM_TAB_LIMIT, teamTabChats, teamTabDelegated } from './team-tab';

// The phone Team tab's two cards (#1621 step 6).

const room = (id: string, title = id) => ({ kind: 'rollout' as const, id, title });

describe('team chats on the Team tab', () => {
  it('shows the chats people talked in, newest first, three at most', () => {
    const rooms = [room('a'), room('b'), room('c'), room('d'), room('e')];
    const summaries = {
      'rollout:a': { unread: 0, last: { text: 'old', at: '2026-12-20T10:00:00Z' } },
      'rollout:b': { unread: 2, last: { text: 'new', at: '2026-12-22T10:00:00Z' } },
      'rollout:c': { unread: 0, last: null },
      'rollout:d': { unread: 1, last: { text: 'mid', at: '2026-12-21T10:00:00Z' } },
      'rollout:e': { unread: 0, last: { text: 'older', at: '2026-12-19T10:00:00Z' } },
    };
    expect(teamTabChats(rooms, summaries).map((entry) => entry.id)).toEqual(['b', 'd', 'a']);
    expect(TEAM_TAB_LIMIT).toBe(3);
  });

  it('shows nothing when nobody has written yet', () => {
    expect(teamTabChats([room('a')], {})).toEqual([]);
  });
});

describe('you delegated on the Team tab', () => {
  it('keeps the top three rows and the full open count', () => {
    const rows = [1, 2, 3, 4, 5].map((n) => ({ id: String(n) }));
    expect(teamTabDelegated({ open: 7, rows })).toEqual({ open: 7, rows: rows.slice(0, 3) });
  });
});

describe('the rooms the Team tab reads', () => {
  it('lists every drop and every open project as a chat', async () => {
    const { teamTabRooms } = await import('./team-tab');
    expect(
      teamTabRooms({
        releases: [{ id: 'r1', title: 'Lagos Nights' }],
        projects: [{ id: 'p1', title: 'Water Sign EP' }],
      })
    ).toEqual([
      { kind: 'rollout', id: 'r1', title: 'Lagos Nights' },
      { kind: 'project', id: 'p1', title: 'Water Sign EP' },
    ]);
  });

  it('orders project and drop chats together by newest talk', () => {
    const rooms = [
      { kind: 'rollout' as const, id: 'r1', title: 'Lagos Nights' },
      { kind: 'project' as const, id: 'p1', title: 'Water Sign EP' },
    ];
    const summaries = {
      'rollout:r1': { unread: 0, last: { text: 'a', at: '2026-12-21T10:00:00Z' } },
      'project:p1': { unread: 1, last: { text: 'b', at: '2026-12-22T10:00:00Z' } },
    };
    expect(teamTabChats(rooms, summaries).map((room) => room.id)).toEqual(['p1', 'r1']);
  });
});
