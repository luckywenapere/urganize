import { describe, expect, it, vi } from 'vitest';
import type { Db } from '@/lib/supabase/database';
import { joinArtists } from './artist-merge-server';

function fakeAdmin(statuses: string[]) {
  const rpc = vi.fn(async () => ({ error: { message: 'stop here' } }));
  const rows = statuses.map((verification_status, i) => ({ id: `a${i}`, verification_status }));
  const from = () => ({ select: () => ({ eq: () => ({ in: async () => ({ data: rows, error: null }) }) }) });
  return { client: { from, rpc } as unknown as Db, rpc };
}
const input = { workspaceId: 'w1', keepId: 'a0', dropId: 'a1' };

describe('joinArtists (#1853)', () => {
  it('refuses when either artist was taken down', async () => {
    for (const statuses of [['verified', 'taken_down'], ['taken_down', 'unverified']]) {
      const { client, rpc } = fakeAdmin(statuses);
      expect(await joinArtists(client, input as Parameters<typeof joinArtists>[1])).toMatch(/took one of these artists down/);
      expect(rpc).not.toHaveBeenCalled();
    }
  });

  it('still joins two artists that are not taken down', async () => {
    const { client, rpc } = fakeAdmin(['verified', 'unverified']);
    await joinArtists(client, input as Parameters<typeof joinArtists>[1]);
    expect(rpc).toHaveBeenCalledWith('merge_artists', { p_keep: 'a0', p_drop: 'a1' });
  });
});
