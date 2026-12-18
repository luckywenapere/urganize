import { describe, expect, it, vi } from 'vitest';
import type { Db } from './supabase/database';
import { BUY_COVER_FALLBACK_COLOR, songCover } from './song-sales-server';
import { artistCoverColor } from './next-records';

// A fake database that answers one projects read (#1620).
function fakeAdmin(row: Record<string, unknown> | null, error: unknown = null): Db {
  const chain = {
    select: () => chain,
    eq: () => chain,
    maybeSingle: async () => ({ data: row, error }),
  };
  return { from: () => chain } as unknown as Db;
}

describe('songCover', () => {
  it('signs the project cover and keeps its chosen colour', async () => {
    const sign = vi.fn(async () => 'https://signed/cover.jpg');
    const cover = await songCover(
      fakeAdmin({ artist_id: 'a1', cover_path: 'record/r1/cover/x.jpg', cover_color: '#3b2a52' }),
      { recordId: 'r1' },
      sign
    );
    expect(cover).toEqual({ url: 'https://signed/cover.jpg', color: '#3b2a52' });
    expect(sign).toHaveBeenCalledWith(expect.anything(), 'record/r1/cover/x.jpg');
  });

  it("uses the artist's colour when the project has no colour or picture", async () => {
    const sign = vi.fn(async () => 'never');
    const cover = await songCover(fakeAdmin({ artist_id: 'a1', cover_path: null, cover_color: null }), { recordId: 'r1' }, sign);
    expect(cover).toEqual({ url: null, color: artistCoverColor('a1') });
    expect(sign).not.toHaveBeenCalled();
  });

  it('falls back to the dark colour with no project, a missing row or a read error', async () => {
    const sign = vi.fn(async () => 'never');
    for (const [admin, song] of [
      [fakeAdmin(null), { recordId: null }],
      [fakeAdmin(null), { recordId: 'r1' }],
      [fakeAdmin(null, { message: 'down' }), { recordId: 'r1' }],
    ] as const) {
      expect(await songCover(admin, song, sign)).toEqual({ url: null, color: BUY_COVER_FALLBACK_COLOR });
    }
  });

  it('never fails the page when the picture will not sign', async () => {
    const cover = await songCover(
      fakeAdmin({ artist_id: 'a1', cover_path: 'record/r1/cover/x.jpg', cover_color: null }),
      { recordId: 'r1' },
      async () => {
        throw new Error('storage down');
      }
    );
    expect(cover).toEqual({ url: null, color: artistCoverColor('a1') });
  });
});
