import { describe, expect, it } from 'vitest';
import { curatorLine, groupPlaylistsByCurator, isCuratorOpen } from './curator-pick-list';

const pl = (id: string, curatorName: string, over: { curatorKey?: string; creditPrice?: number; name?: string } = {}) => ({
  id,
  name: `List ${id}`,
  curatorName,
  curatorPhotoUrl: null as string | null,
  creditPrice: 0,
  ...over,
});

describe('groupPlaylistsByCurator', () => {
  it('shows each curator once, in list order, with their playlists under them', () => {
    const groups = groupPlaylistsByCurator([
      pl('1', 'Pakman', { curatorKey: '0' }),
      pl('2', 'BLVK', { curatorKey: '1' }),
      pl('3', 'Pakman', { curatorKey: '0' }),
    ]);
    expect(groups.map((g) => [g.curatorName, g.playlists.map((p) => p.id)])).toEqual([
      ['Pakman', ['1', '3']],
      ['BLVK', ['2']],
    ]);
  });

  it('never puts two people with the same name under one row', () => {
    const groups = groupPlaylistsByCurator([pl('1', 'Tunde', { curatorKey: '0' }), pl('2', 'Tunde', { curatorKey: '1' })]);
    expect(groups).toHaveLength(2);
  });

  it('falls back to the name when the list carries no key', () => {
    expect(groupPlaylistsByCurator([pl('1', 'Tunde'), pl('2', 'tunde ')])).toHaveLength(1);
  });

  it('loses no playlist and adds none, for any mix', () => {
    for (let n = 0; n < 30; n += 1) {
      const list = Array.from({ length: n }, (_, i) => pl(String(i), 'Same', { curatorKey: String((i * 7) % 4) }));
      const ids = groupPlaylistsByCurator(list).flatMap((g) => g.playlists.map((p) => p.id));
      expect([...ids].sort()).toEqual(list.map((p) => p.id).sort());
    }
  });

  it('has one price only when every playlist costs the same', () => {
    const price = (...prices: number[]) =>
      groupPlaylistsByCurator(prices.map((creditPrice, i) => pl(String(i), 'A', { creditPrice })))[0].samePrice;
    expect(price(0, 0)).toBe(0);
    expect(price(100, 100)).toBe(100);
    expect(price(0, 100)).toBeNull();
  });
});

describe('curatorLine', () => {
  const group = (...prices: number[]) =>
    groupPlaylistsByCurator(prices.map((creditPrice, i) => pl(String(i), 'A', { creditPrice })))[0];

  it('counts the playlists and says the price once', () => {
    expect(curatorLine(group(0, 0, 0), 0)).toBe('3 playlists · Free');
    expect(curatorLine(group(100, 100), 0)).toBe('2 playlists · 100 credits');
  });

  it('leaves the price to the playlists when they differ', () => {
    expect(curatorLine(group(0, 100), 0)).toBe('2 playlists');
  });

  it('keeps what was picked when the row is closed', () => {
    expect(curatorLine(group(0, 0, 0), 2)).toBe('2 of 3 picked');
  });

  it('names the playlist when there is only one, picked or not', () => {
    expect(curatorLine(group(0), 0)).toBe('List 0 · Free');
    expect(curatorLine(group(0), 1)).toBe('List 0 · Free');
  });
});

describe('isCuratorOpen', () => {
  it('starts closed, but open when that curator is the only one listed', () => {
    expect(isCuratorOpen(undefined, 5)).toBe(false);
    expect(isCuratorOpen(undefined, 1)).toBe(true);
  });

  it('follows the tap after that', () => {
    expect(isCuratorOpen(true, 5)).toBe(true);
    expect(isCuratorOpen(false, 1)).toBe(false);
  });
});
