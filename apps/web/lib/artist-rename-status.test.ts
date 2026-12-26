import { describe, expect, it } from 'vitest';
import type { Db } from '@/lib/supabase/database';
import { renameWorkspaceArtist } from './artists-server';

type Row = Record<string, unknown>;

/** Every read answers with the artist; every write is kept. */
function fakeAdmin(artist: Row) {
  const writes: Array<{ table: string; values: Row }> = [];
  const from = (table: string) => {
    const single = async () => ({ data: table === 'artists' ? artist : null, error: null });
    const builder: Record<string, unknown> = {};
    for (const name of ['select', 'eq', 'neq', 'in', 'order', 'limit']) builder[name] = () => builder;
    const write = (values: Row) => {
      writes.push({ table, values });
      return builder;
    };
    Object.assign(builder, {
      update: write,
      insert: write,
      upsert: write,
      single,
      maybeSingle: single,
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve),
    });
    return builder;
  };
  return { client: { from } as unknown as Db, writes };
}
const artist = { id: 'a1', workspace_id: null, owner_user_id: 'u1', name: 'My Artist', slug: 'my-artist', verification_status: 'verified' };

describe('renaming a verified artist (#1853)', () => {
  it('goes back to pending and writes it in the history', async () => {
    const { client, writes } = fakeAdmin(artist);
    await renameWorkspaceArtist(client, 'a1', 'Someone Else', 'u1');
    expect(writes.find((w) => w.table === 'artists')?.values).toMatchObject({ verification_status: 'unverified', verified_at: null });
    expect(writes.find((w) => w.table === 'artist_verification_events')?.values).toMatchObject({
      artist_id: 'a1',
      action: 'renamed',
      status_after: 'unverified',
      actor_user_id: 'u1',
    });
  });

  it('writes no history when only the capitals change', async () => {
    const { client, writes } = fakeAdmin(artist);
    await renameWorkspaceArtist(client, 'a1', 'MY ARTIST', 'u1');
    expect(writes.find((w) => w.table === 'artists')?.values).not.toHaveProperty('verification_status');
    expect(writes.some((w) => w.table === 'artist_verification_events')).toBe(false);
  });
});
