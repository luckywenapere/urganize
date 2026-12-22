import { describe, expect, it } from 'vitest';
import { RELEASE_MENU_ORDER, groupRolloutMenu } from './release-menu';

describe('the rollout menu groups (2026-10-14 declutter)', () => {
  it('puts every key in a group, in Plan, Release, Promote order, corrections last and unlabelled', () => {
    const groups = groupRolloutMenu(RELEASE_MENU_ORDER.map((key) => ({ key })));
    expect(groups.map((g) => g.label)).toEqual(['Plan', 'Release', 'Promote', null]);
    expect(groups.flatMap((g) => g.entries).length).toBe(RELEASE_MENU_ORDER.length);
    expect(groups[0].entries.map((e) => e.key)).toEqual(['timeline', 'activities', 'brief', 'add-idea', 'chat', 'calendar', 'spend', 'note']);
    expect(groups[1].entries.map((e) => e.key)).toEqual(['coverart', 'metadata', 'distribute', 'fan-page', 'music', 'files']);
    expect(groups[2].entries.map((e) => e.key)).toEqual(['pitch', 'pitchkit', 'promo', 'creatives', 'share', 'capture']);
    expect(groups[3].entries.map((e) => e.key)).toEqual(['release-date', 'change-artist', 'mark-test', 'archive', 'delete']);
  });

  it('drops empty groups', () => {
    expect(groupRolloutMenu([{ key: 'timeline' as const }]).map((g) => g.label)).toEqual(['Plan']);
  });
});
