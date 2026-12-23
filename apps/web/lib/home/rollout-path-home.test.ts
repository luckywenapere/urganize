import { describe, expect, it } from 'vitest';
import { homePathReleases, nextDropId, ownedReleaseIds, showsPathSkeleton } from './rollout-path-home';

const ME = 'me';
const drops = [
  { id: 'a', title: 'Sunday Light', releaseDate: '2027-03-19', ownerUserId: ME },
  { id: 'b', title: 'Lagos Rain', releaseDate: null, ownerUserId: 'chi' },
];

describe('ownedReleaseIds', () => {
  it('holds the drops the viewer owns', () => {
    expect([...ownedReleaseIds(drops, ME)]).toEqual(['a']);
  });

  it('is empty with no viewer', () => {
    expect(ownedReleaseIds(drops, '').size).toBe(0);
  });
});

describe('homePathReleases', () => {
  it('fills in owner, team size and invites from the team', () => {
    expect(homePathReleases(drops, ME, { memberCount: 1, invitedCount: 0, sharedReleaseIds: new Set() })).toEqual([
      { id: 'a', title: 'Sunday Light', releaseDate: '2027-03-19', ownedByViewer: true, teamSize: 1, inviteSent: false },
      { id: 'b', title: 'Lagos Rain', releaseDate: null, ownedByViewer: false, teamSize: 1, inviteSent: false },
    ]);
  });

  it('counts a waiting invite for every drop, and a shared link for its own drop', () => {
    const withInvite = homePathReleases(drops, ME, { memberCount: 1, invitedCount: 2, sharedReleaseIds: new Set() });
    expect(withInvite.map((entry) => entry.inviteSent)).toEqual([true, true]);
    const withLink = homePathReleases(drops, ME, { memberCount: 1, invitedCount: 0, sharedReleaseIds: new Set(['b']) });
    expect(withLink.map((entry) => entry.inviteSent)).toEqual([false, true]);
  });

  it('never counts a team as smaller than the viewer', () => {
    expect(homePathReleases(drops, ME, { memberCount: 0, invitedCount: 0, sharedReleaseIds: new Set() })[0].teamSize).toBe(1);
  });
});

describe('showsPathSkeleton', () => {
  it('draws the path skeleton while a cached drop is before its release day', () => {
    expect(showsPathSkeleton(true, drops, '2027-01-06')).toBe(true);
  });

  it('draws the list skeleton when the switch is off or no drop is coming', () => {
    expect(showsPathSkeleton(false, drops, '2027-01-06')).toBe(false);
    expect(showsPathSkeleton(true, [], '2027-01-06')).toBe(false);
    expect(showsPathSkeleton(true, [{ ...drops[0], releaseDate: '2026-12-01', ownerUserId: ME }], '2027-01-06')).toBe(false);
  });
});

describe('nextDropId', () => {
  const order = ['mar', 'may', 'jul'];

  it('steps to the next drop in order', () => {
    expect(nextDropId(order, 'mar')).toBe('may');
    expect(nextDropId(order, 'may')).toBe('jul');
  });

  it('wraps round to the first after the last', () => {
    expect(nextDropId(order, 'jul')).toBe('mar');
  });

  it('starts at the first when the current drop is gone, and gives nothing with no other drop', () => {
    expect(nextDropId(order, 'gone')).toBe('mar');
    expect(nextDropId(['mar'], 'mar')).toBeNull();
    expect(nextDropId([], 'mar')).toBeNull();
  });
});
