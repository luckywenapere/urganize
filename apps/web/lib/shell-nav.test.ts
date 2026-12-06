import { describe, expect, it } from 'vitest';
import {
  activeMobileTab,
  activeShellArea,
  buildMobileTabs,
  buildMoreItems,
  buildShellAreas,
  shellPageTitle,
  topBarAreas,
  visibleSubTabs,
  type ShellFlags,
} from './shell-nav';

const ALL_ON: ShellFlags = {
  notes: true,
  pitching: true,
  directory: true,
  artistPage: true,
  relationships: true,
  pressKits: true,
  opportunities: true,
};
const ALL_OFF: ShellFlags = {
  notes: false,
  pitching: false,
  directory: false,
  artistPage: false,
  relationships: false,
  pressKits: false,
  opportunities: false,
};

describe('shell nav', () => {
  it('offers Artists, AI, Team (Home left Oct 29, 2026, #876; Audience cut Oct 16, 2026)', () => {
    expect(buildShellAreas(ALL_ON).map((a) => a.key)).toEqual([
      'catalogue',
      'urgans',
      'marketplace',
      'rollouts',
      'relationships',
      'opportunities',
    ]);
  });

  it('drops Opportunities and parks Relationships while they are paused (Oct 27 and 29, 2026)', () => {
    expect(buildShellAreas(ALL_OFF).map((a) => a.key)).toEqual(['catalogue', 'urgans', 'rollouts']);
    // Directory alone does not bring the Relationships pill back (#853), but it
    // does bring the Marketplace (#1546).
    expect(buildShellAreas({ ...ALL_OFF, directory: true }).map((a) => a.key)).toEqual(['catalogue', 'urgans', 'marketplace', 'rollouts']);
    expect(buildMoreItems(buildShellAreas(ALL_OFF)).map((i) => i.key)).toEqual([]);
  });

  it('Rollouts took Team\'s place (Nov 2, 2026): one destination, lit on its page', () => {
    const areas = buildShellAreas(ALL_OFF);
    const rollouts = areas.find((a) => a.key === 'rollouts')!;
    expect(rollouts.href).toBe('/dashboard/sessions');
    expect(rollouts.subTabs).toEqual([]);
    expect(activeShellArea(areas, '/dashboard/sessions')?.key).toBe('rollouts');
    expect(activeMobileTab(areas, '/dashboard/sessions')).toBe('rollouts');
    // Team is a page of Settings now, not in the menu.
    expect(areas.some((a) => a.key === 'team')).toBe(false);
  });

  it('leaves Rollouts out of the computer top bar (Nov 12, 2026, #1218): its chats live in the Assistant', () => {
    const areas = buildShellAreas(ALL_OFF);
    expect(topBarAreas(areas).map((a) => a.key)).toEqual(['catalogue', 'urgans']);
    // The chat's tab reads "Ask Chappi" at every width since #1320 (the
    // computer's top bar since #1305).
    expect(topBarAreas(areas).find((a) => a.key === 'urgans')?.label).toBe('Ask Chappi');
    expect(areas.find((a) => a.key === 'urgans')?.label).toBe('Ask Chappi');
    expect(topBarAreas(buildShellAreas(ALL_ON)).map((a) => a.key)).toEqual(['catalogue', 'urgans', 'marketplace', 'relationships', 'opportunities']);
    // The phone's bottom bar keeps it.
    expect(buildMobileTabs(areas).map((t) => t.key)).toContain('rollouts');
  });

  it('marks areas with nothing built as not live, so their page says coming soon', () => {
    const areas = buildShellAreas(ALL_OFF);
    const live = Object.fromEntries(areas.map((a) => [a.key, a.live]));
    expect(live).toEqual({
      urgans: true,
      catalogue: true,
      rollouts: true,
    });
  });

  it('opportunities is live when on, and Audience is off the nav (URG-319)', () => {
    const areas = buildShellAreas(ALL_ON);
    expect(areas.find((a) => a.key === 'opportunities')?.live).toBe(true);
    expect(areas.find((a) => a.key === 'audience')).toBeUndefined();
  });

  it('relationships lands on Directory, then My People, and Shows is not a tab (URG-303)', () => {
    const rel = buildShellAreas(ALL_ON).find((a) => a.key === 'relationships')!;
    expect(rel.href).toBe('/dashboard/directory');
    expect(rel.subTabs.map((t) => t.label)).toEqual(['Directory', 'My People']);
    expect(
      buildShellAreas({ ...ALL_OFF, relationships: true }).find((a) => a.key === 'relationships')?.href
    ).toBe('/dashboard/relationships');
    expect(buildShellAreas(ALL_OFF).find((a) => a.key === 'relationships')).toBeUndefined();
  });

  it('catalogue is the artist list, with Rollouts only when the artist page is off (Oct 30, 2026)', () => {
    const labels = (flags: ShellFlags) =>
      buildShellAreas(flags)
        .find((a) => a.key === 'catalogue')!
        .subTabs.map((t) => t.label);
    expect(labels(ALL_OFF)).toEqual(['Rollouts']);
    expect(labels(ALL_ON)).toEqual(['Artists', 'Notes']);
    expect(labels({ ...ALL_ON, notes: false })).toEqual(['Artists']);
  });

  it('shows the sub-tab row only when there is a choice', () => {
    const areas = buildShellAreas(ALL_OFF);
    expect(visibleSubTabs(activeShellArea(areas, '/dashboard/team'))).toEqual([]);
    const on = buildShellAreas(ALL_ON);
    expect(visibleSubTabs(activeShellArea(on, '/dashboard')).length).toBe(2);
    // Artists alone: no tab row at all (founder, Oct 30, 2026).
    const artistsOnly = buildShellAreas({ ...ALL_ON, notes: false });
    expect(visibleSubTabs(activeShellArea(artistsOnly, '/dashboard'))).toEqual([]);
    expect(visibleSubTabs(null)).toEqual([]);
  });

  it('lights the right area for every route, and none for pages outside the six', () => {
    const areas = buildShellAreas(ALL_ON);
    const at = (p: string) => activeShellArea(areas, p)?.key ?? null;
    expect(at('/dashboard/home')).toBeNull();
    expect(at('/dashboard/sessions')).toBe('rollouts');
    expect(at('/dashboard')).toBe('catalogue');
    expect(at('/dashboard/artists/abc')).toBe('catalogue');
    expect(at('/dashboard/abc')).toBe('catalogue');
    expect(at('/dashboard/abc/records/r1')).toBe('catalogue');
    expect(at('/dashboard/distribute')).toBe('catalogue');
    expect(at('/dashboard/notes')).toBe('catalogue');
    expect(at('/dashboard/directory')).toBe('relationships');
    // A bridge into a rollout's Pitch tab, in no area of its own.
    expect(at('/dashboard/pitching')).toBeNull();
    expect(at('/dashboard/relationships/p1')).toBe('relationships');
    expect(at('/dashboard/opportunities')).toBe('opportunities');
    expect(at('/dashboard/audience')).toBeNull();
    expect(at('/dashboard/urgans')).toBe('urgans');
    expect(at('/dashboard/credits')).toBeNull();
    expect(at('/settings')).toBeNull();
  });

  it('does not treat a longer path that merely starts with the same letters as a match', () => {
    const areas = buildShellAreas(ALL_ON);
    expect(activeShellArea(areas, '/dashboardx')).toBeNull();
    expect(activeShellArea(areas, '/dashboard/teamwork')?.key).not.toBe('team');
    expect(activeShellArea(areas, '/dashboard/urgansx')?.key).not.toBe('urgans');
  });

  it('lights the matching sub-tab', () => {
    const area = buildShellAreas(ALL_ON).find((a) => a.key === 'catalogue')!;
    const lit = (p: string) => area.subTabs.filter((t) => t.isActive(p)).map((t) => t.key);
    expect(lit('/dashboard')).toEqual(['artists']);
    expect(lit('/dashboard/abc')).toEqual(['artists']);
    expect(lit('/dashboard/artists')).toEqual(['artists']);
    expect(lit('/dashboard/notes')).toEqual(['notes']);
  });

  it('gives each Artists-section tab its own action, drawn by the tab row (tab jump fix, Oct 18, 2026)', () => {
    const area = buildShellAreas(ALL_ON).find((a) => a.key === 'catalogue')!;
    const action = (key: string) => area.subTabs.find((t) => t.key === key)!.action;
    // Add artist opens the Add an artist sheet (search first, #882), over the
    // Artists page itself, so the tab under it does not change.
    expect(action('artists')).toEqual({ label: 'Add artist', press: 'addArtist' });
    expect(area.subTabs.some((t) => t.key === 'releases')).toBe(false);
    // Notes keeps the slot's space with no button.
    expect(action('notes')).toBeNull();
    // With the artist page off, Rollouts alone still carries New rollout.
    const off = buildShellAreas(ALL_OFF).find((a) => a.key === 'catalogue')!;
    expect(off.subTabs.map((t) => t.action)).toEqual([{ label: 'New rollout', press: 'openCreate' }]);
  });

  it('phone bottom bar is Home, Assistant, Team (#876, #886); More holds the rest', () => {
    expect(buildMobileTabs().map((t) => t.key)).toEqual(['catalogue', 'urgans', 'rollouts']);
    expect(buildMobileTabs().map((t) => t.label)).toEqual(['Home', 'Ask Chappi', 'Rollouts']);
    // The Artists tab lands on Artists when the artist page is on, Rollouts when it is off.
    expect(buildMobileTabs(buildShellAreas(ALL_ON))[0].href).toBe('/dashboard');
    expect(buildMobileTabs(buildShellAreas(ALL_OFF))[0].href).toBe('/dashboard');
    // A role view that tucks Team leaves it off the bar.
    const noTeam = buildShellAreas(ALL_OFF).filter((a) => a.key !== 'rollouts');
    expect(buildMobileTabs(noTeam).map((t) => t.key)).toEqual(['catalogue', 'urgans']);
    expect(buildMoreItems(buildShellAreas(ALL_ON)).map((i) => i.key)).toEqual([
      'relationships',
      'opportunities',
    ]);
  });

  it('flags unbuilt areas as soon in the More sheet', () => {
    const soon = Object.fromEntries(
      buildMoreItems(buildShellAreas(ALL_ON)).map((i) => [i.key, i.soon])
    );
    expect(soon).toEqual({ relationships: false, opportunities: false });
  });

  it('lights More for an area the bar does not carry, AI for its page', () => {
    const areas = buildShellAreas(ALL_ON);
    expect(activeMobileTab(areas, '/dashboard/artists')).toBe('catalogue');
    expect(activeMobileTab(areas, '/dashboard/sessions')).toBe('rollouts');
    expect(activeMobileTab(areas, '/dashboard/urgans')).toBe('urgans');
    expect(activeMobileTab(areas, '/dashboard/directory')).toBe('more');
    expect(activeMobileTab(areas, '/settings')).toBe('more');
  });
});

describe('the Marketplace (#1546)', () => {
  it('is an area when the Directory or pitching is on, and not when both are off', () => {
    expect(buildShellAreas(ALL_OFF).some((a) => a.key === 'marketplace')).toBe(false);
    expect(buildShellAreas({ ...ALL_OFF, pitching: true }).some((a) => a.key === 'marketplace')).toBe(true);
  });

  it('has a phone tab, and the tab lights on its page', () => {
    const areas = buildShellAreas({ ...ALL_OFF, directory: true });
    expect(buildMobileTabs(areas).map((tab) => tab.key)).toContain('marketplace');
    expect(activeMobileTab(areas, '/dashboard/marketplace')).toBe('marketplace');
    expect(activeShellArea(areas, '/dashboard/marketplace')?.key).toBe('marketplace');
  });
});
