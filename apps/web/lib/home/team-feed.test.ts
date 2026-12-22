import { describe, expect, it } from 'vitest';
import { buildTeamFeed, finishedStatusOf, type TeamFeedInput } from './team-feed';

// What your team did (#1613 mock, #1621 step 4): one line per person, per
// rollout, per day, newest first, only what the viewer can open.

const base = (over: Partial<TeamFeedInput> = {}): TeamFeedInput => ({
  viewerId: 'me',
  today: '2026-12-22',
  events: [],
  tasks: {
    t1: { title: 'Cover art', releaseId: 'r1' },
    t2: { title: 'Press photos', releaseId: 'r1' },
    t3: { title: 'Blog list', releaseId: 'r1' },
    t4: { title: 'Master to TRM', releaseId: 'r2' },
  },
  releases: [
    { id: 'r1', title: 'Lagos Nights', artistName: 'Ayo Lane', releaseDate: '2027-01-03' },
    { id: 'r2', title: 'Water Sign', artistName: 'Kemi', releaseDate: '2026-12-21' },
  ],
  people: { tolu: 'Tolu Adeyemi', kemi: 'Kemi Bello', me: 'Oyin' },
  ...over,
});

describe('what your team did', () => {
  it("joins one person's ticks on one rollout in a day into one line", () => {
    const feed = buildTeamFeed(
      base({
        events: [
          { kind: 'finished', actorId: 'tolu', taskId: 't1', at: '2026-12-22T13:10:00Z' },
          { kind: 'finished', actorId: 'tolu', taskId: 't2', at: '2026-12-22T10:00:00Z' },
          { kind: 'finished', actorId: 'tolu', taskId: 't3', at: '2026-12-22T09:00:00Z' },
        ],
        releases: [{ id: 'r1', title: 'Lagos Nights', artistName: 'Ayo Lane', releaseDate: '2027-01-03' }],
      })
    );
    expect(feed).toEqual([
      {
        day: 'Today',
        lines: [
          {
            id: 'finished:tolu:r1:2026-12-22',
            personId: 'tolu',
            person: 'Tolu',
            text: 'Tolu finished “Cover art” and 2 more',
            sub: 'Lagos Nights · Ayo Lane · 2:10 pm',
            taskId: 't1',
            releaseId: 'r1',
          },
        ],
      },
    ]);
  });

  it('leaves out your own work and anything on a rollout you cannot open', () => {
    const feed = buildTeamFeed(
      base({
        events: [
          { kind: 'finished', actorId: 'me', taskId: 't1', at: '2026-12-22T09:00:00Z' },
          { kind: 'finished', actorId: 'kemi', taskId: 'unknown', at: '2026-12-22T09:00:00Z' },
        ],
        releases: [],
      })
    );
    expect(feed).toEqual([]);
  });

  it('names comments, and puts a release day in as its own line', () => {
    const feed = buildTeamFeed(
      base({
        events: [{ kind: 'commented', actorId: 'kemi', taskId: 't4', at: '2026-12-21T16:30:00Z' }],
      })
    );
    expect(feed).toHaveLength(1);
    expect(feed[0].day).toBe('Yesterday');
    expect(feed[0].lines.map((line) => line.text)).toEqual(['Kemi commented on “Master to TRM”', 'Water Sign came out']);
    expect(feed[0].lines[1].sub).toBe('Kemi');
  });

  it('keeps today before yesterday and drops older days', () => {
    const feed = buildTeamFeed(
      base({
        events: [
          { kind: 'finished', actorId: 'kemi', taskId: 't4', at: '2026-12-20T09:00:00Z' },
          { kind: 'finished', actorId: 'tolu', taskId: 't1', at: '2026-12-21T09:00:00Z' },
          { kind: 'commented', actorId: 'kemi', taskId: 't2', at: '2026-12-22T09:00:00Z' },
        ],
        releases: [{ id: 'r1', title: 'Lagos Nights', artistName: 'Ayo Lane', releaseDate: '2027-01-03' }],
        tasks: { t1: { title: 'Cover art', releaseId: 'r1' }, t2: { title: 'Press photos', releaseId: 'r1' } },
      })
    );
    expect(feed.map((group) => group.day)).toEqual(['Today', 'Yesterday']);
  });

  it('uses Lagos days, not UTC days', () => {
    // 23:30 UTC on the 21st is 00:30 on the 22nd in Lagos.
    const feed = buildTeamFeed(
      base({ events: [{ kind: 'finished', actorId: 'tolu', taskId: 't1', at: '2026-12-21T23:30:00Z' }], releases: [base().releases[0]] })
    );
    expect(feed[0].day).toBe('Today');
    expect(feed[0].lines[0].sub).toBe('Lagos Nights · Ayo Lane · 12:30 am');
  });
});

describe('the finished status in the update log', () => {
  it('records the new status only when it was changed', () => {
    expect(finishedStatusOf({ status: 'done' })).toEqual({ status: 'done' });
    expect(finishedStatusOf({ title: 'x' })).toEqual({});
  });
});

describe('reviews and playlist adds in what your team did', () => {
  it('says how an activity went, in plain words', () => {
    const feed = buildTeamFeed(
      base({
        events: [
          { kind: 'reviewed', actorId: 'kemi', taskId: 't1', rating: 'went_well', at: '2026-12-22T10:20:00Z' },
          { kind: 'reviewed', actorId: 'tolu', taskId: 't2', rating: 'not_to_plan', at: '2026-12-22T09:00:00Z' },
        ],
      })
    );
    expect(feed[0].lines.map((line) => line.text)).toEqual([
      'Kemi said “Cover art” went well',
      'Tolu said “Press photos” did not go to plan',
    ]);
    expect(feed[0].lines[0].taskId).toBe('t1');
  });

  it('names the playlist a song got onto, and opens the drop', () => {
    const feed = buildTeamFeed(
      base({
        events: [
          { kind: 'playlisted', actorId: 'kemi', releaseId: 'r1', playlistName: 'Naija Fresh', at: '2026-12-22T15:30:00Z' },
        ],
      })
    );
    expect(feed[0].lines[0]).toMatchObject({
      text: 'Kemi got “Lagos Nights” on a playlist',
      sub: 'Naija Fresh playlist · Ayo Lane · 4:30 pm',
      taskId: null,
      releaseId: 'r1',
    });
  });

  it('drops a playlist add on a drop you cannot open, and your own', () => {
    const feed = buildTeamFeed(
      base({
        events: [
          { kind: 'playlisted', actorId: 'kemi', releaseId: 'nope', playlistName: 'X', at: '2026-12-22T15:30:00Z' },
          { kind: 'playlisted', actorId: 'me', releaseId: 'r1', playlistName: 'Y', at: '2026-12-22T15:30:00Z' },
        ],
        releases: [base().releases[0]],
      })
    );
    expect(feed).toEqual([]);
  });
});
