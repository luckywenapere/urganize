import { describe, expect, it } from 'vitest';
import { joinedNote, leadTypeFromSignup, planAppUsers, stageForAppTeam, type AppTeam } from './app-users';

function team(over: Partial<AppTeam> & { workspaceId: string }): AppTeam {
  return {
    teamName: 'Northside',
    createdAt: '2026-11-28T10:00:00Z',
    ownerUserId: `u-${over.workspaceId}`,
    ownerName: 'Seyi Martins',
    ownerEmail: `${over.workspaceId}@x.ng`,
    ownerRole: 'manager',
    plan: null,
    state: 'walled',
    reason: 'trial_expired',
    ...over,
  };
}

const none = { has: () => false };

describe('stageForAppTeam', () => {
  it('maps the plan to a stage', () => {
    expect(stageForAppTeam('paid', 'owner_paid').stage).toBe('paying');
    expect(stageForAppTeam('trial', 'trial_active').stage).toBe('trial');
    expect(stageForAppTeam('grace', 'trial_grace').stage).toBe('trial');
    expect(stageForAppTeam('comped', 'comped').stage).toBe('trial');
    expect(stageForAppTeam('read_only', 'payment_failed')).toEqual({ stage: 'lost', closedReason: 'Stopped paying', group: 'stopped' });
    expect(stageForAppTeam('read_only', 'trial_cancelled').stage).toBe('new');
    expect(stageForAppTeam('walled', 'trial_expired').stage).toBe('new');
  });
});

describe('leadTypeFromSignup', () => {
  it('guesses from the plan, then the sign-up answer', () => {
    expect(leadTypeFromSignup('manager', 'label')).toBe('label');
    expect(leadTypeFromSignup('artist', null)).toBe('artist');
    expect(leadTypeFromSignup('artist-manager', null)).toBe('manager');
    expect(leadTypeFromSignup('team-member', null)).toBe('other');
    expect(leadTypeFromSignup(null, null)).toBe('other');
  });
});

describe('planAppUsers', () => {
  it('adds new owners, links known emails, skips our own and duplicates', () => {
    const plan = planAppUsers(
      [
        team({ workspaceId: 'a', state: 'paid', reason: 'owner_paid' }),
        team({ workspaceId: 'b', ownerEmail: 'Known@X.ng' }),
        team({ workspaceId: 'c', ownerEmail: 'us@urganize.app' }),
        team({ workspaceId: 'd', ownerEmail: null }),
        team({ workspaceId: 'e', ownerEmail: 'a@x.ng', createdAt: '2026-10-01T00:00:00Z' }),
      ],
      [{ id: 'p1', email: 'known@x.ng' }],
      { has: (email: string) => email === 'us@urganize.app' }
    );
    expect(plan.add.map((row) => row.workspaceId)).toEqual(['a']);
    expect(plan.add[0]).toMatchObject({ email: 'a@x.ng', stage: 'paying', leadType: 'manager' });
    expect(plan.link).toEqual([{ personId: 'p1', team: expect.objectContaining({ workspaceId: 'b' }) }]);
    expect(plan.counts).toEqual({ paying: 1, trial: 0, stopped: 0, never_paid: 0 });
  });

  it('names a person by their email when the profile has no name', () => {
    const plan = planAppUsers([team({ workspaceId: 'x', ownerName: ' ', ownerEmail: 'tunde@x.ng' })], [], none);
    expect(plan.add[0].name).toBe('tunde');
    expect(plan.counts.never_paid).toBe(1);
  });
});

describe('joinedNote', () => {
  it('says when, which team and the plan', () => {
    expect(joinedNote(team({ workspaceId: 'a', state: 'paid', reason: 'owner_paid', plan: 'manager' }), () => '28 Nov')).toBe(
      'Joined the app on 28 Nov as team Northside. Paying, Pro plan.'
    );
    expect(joinedNote(team({ workspaceId: 'a', teamName: null, createdAt: null }), () => '')).toBe('Joined the app. Never paid.');
  });
});
