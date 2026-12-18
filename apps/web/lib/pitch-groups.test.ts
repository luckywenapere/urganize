import { describe, expect, it } from 'vitest';
import { groupPitchesByCurator, playlistCountLabel } from './pitch-groups';

const p = (id: string, curatorName: string, curatorPhotoUrl: string | null = null) => ({ id, curatorName, curatorPhotoUrl });

describe('groupPitchesByCurator', () => {
  it('shows each curator once, in the order their first pitch came', () => {
    const groups = groupPitchesByCurator([p('1', 'Soundwave'), p('2', 'BLVK'), p('3', 'Soundwave')]);
    expect(groups.map((g) => g.curatorName)).toEqual(['Soundwave', 'BLVK']);
    expect(groups[0].pitches.map((x) => x.id)).toEqual(['1', '3']);
  });

  it('treats case and outer spaces as the same curator', () => {
    const groups = groupPitchesByCurator([p('1', 'Soundwave '), p('2', 'soundwave')]);
    expect(groups).toHaveLength(1);
    expect(groups[0].pitches).toHaveLength(2);
  });

  it('keeps the first photo it finds', () => {
    const [group] = groupPitchesByCurator([p('1', 'A'), p('2', 'A', 'x.jpg')]);
    expect(group.curatorPhotoUrl).toBe('x.jpg');
  });

  it('loses no pitch and adds none, for any mix', () => {
    const names = ['A', 'b', 'B', ' a', 'C'];
    for (let n = 0; n < 40; n += 1) {
      const list = Array.from({ length: n }, (_, i) => p(String(i), names[(i * 7) % names.length]));
      const groups = groupPitchesByCurator(list);
      expect(groups.flatMap((g) => g.pitches).map((x) => x.id).sort()).toEqual(list.map((x) => x.id).sort());
      expect(new Set(groups.map((g) => g.key)).size).toBe(groups.length);
    }
  });
});

describe('playlistCountLabel', () => {
  it('says playlist for one and playlists for more', () => {
    expect(playlistCountLabel(1)).toBe('1 playlist');
    expect(playlistCountLabel(3)).toBe('3 playlists');
  });
});
