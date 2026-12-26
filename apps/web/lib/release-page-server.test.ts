import { describe, expect, it } from 'vitest';
import type { Db } from '@/lib/supabase/database';
import { ensureReleasePageUrl, readReleasePageUrl, shouldAskAltlink } from './release-page-server';

type Release = { id: string; title: string; artist_name: string; page_slug: string | null };

/** Just enough of the client for the address claim, with the unique index. */
function fakeAdmin(rows: Release[], options: { stealOnFirstWrite?: string; status?: string } = {}) {
  let writes = 0;
  const admin = {
    from(table: string) {
      if (table === 'artists') {
        const artist = { id: 'a1', name: 'Dorian', verification_status: options.status ?? 'verified' };
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: artist, error: null }) }) }) };
      }
      expect(table).toBe('releases');
      return {
        select() {
          return {
            eq(_col: string, id: string) {
              return { maybeSingle: async () => {
                const row = rows.find((r) => r.id === id);
                return { data: row ? { ...row, artist_id: 'a1' } : null, error: null };
              } };
            },
          };
        },
        update(patch: { page_slug: string }) {
          return {
            eq(_col: string, id: string) {
              return {
                is() {
                  return {
                    async select() {
                      writes += 1;
                      const row = rows.find((r) => r.id === id)!;
                      if (writes === 1 && options.stealOnFirstWrite) row.page_slug = options.stealOnFirstWrite;
                      if (row.page_slug) return { data: [], error: null };
                      if (rows.some((r) => r.page_slug === patch.page_slug)) {
                        return { data: null, error: { code: '23505', message: 'duplicate' } };
                      }
                      row.page_slug = patch.page_slug;
                      return { data: [{ page_slug: patch.page_slug }], error: null };
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };
  return admin as unknown as Db;
}

describe('ensureReleasePageUrl', () => {
  it('claims artist/release the first time', async () => {
    const rows = [{ id: 'r1', title: 'Lagos Nights', artist_name: 'Dorian', page_slug: null }];
    expect(await ensureReleasePageUrl(fakeAdmin(rows), 'r1')).toBe('https://urganize.co/dorian/lagos-nights');
    expect(rows[0].page_slug).toBe('dorian/lagos-nights');
  });

  it('keeps the address it already has, even after a rename', async () => {
    const rows = [{ id: 'r1', title: 'New Name', artist_name: 'Dorian', page_slug: 'dorian/lagos-nights' }];
    expect(await ensureReleasePageUrl(fakeAdmin(rows), 'r1')).toBe('https://urganize.co/dorian/lagos-nights');
  });

  it('moves on to -2 when another team holds the address', async () => {
    const rows = [
      { id: 'other', title: 'Lagos Nights', artist_name: 'Dorian', page_slug: 'dorian/lagos-nights' },
      { id: 'r1', title: 'Lagos Nights', artist_name: 'Dorian', page_slug: null },
    ];
    expect(await ensureReleasePageUrl(fakeAdmin(rows), 'r1')).toBe('https://urganize.co/dorian/lagos-nights-2');
  });

  it('returns the address a second request claimed first, never a second one', async () => {
    const rows = [{ id: 'r1', title: 'Lagos Nights', artist_name: 'Dorian', page_slug: null }];
    const url = await ensureReleasePageUrl(fakeAdmin(rows, { stealOnFirstWrite: 'dorian/lagos-nights' }), 'r1');
    expect(url).toBe('https://urganize.co/dorian/lagos-nights');
  });

  it('waits for a verified artist, but keeps an address that was already claimed (#1853)', async () => {
    const rows = [{ id: 'r1', title: 'Lagos Nights', artist_name: 'Dorian', page_slug: null as string | null }];
    expect(await ensureReleasePageUrl(fakeAdmin(rows, { status: 'unverified' }), 'r1')).toBeNull();
    expect(rows[0].page_slug).toBeNull();
    rows[0].page_slug = 'dorian/lagos-nights';
    expect(await ensureReleasePageUrl(fakeAdmin(rows, { status: 'unverified' }), 'r1')).toBe('https://urganize.co/dorian/lagos-nights');
  });

  it('is null for a rollout that does not exist', async () => {
    expect(await ensureReleasePageUrl(fakeAdmin([]), 'nope')).toBeNull();
  });
});

describe('readReleasePageUrl', () => {
  it('never claims one', async () => {
    const rows = [{ id: 'r1', title: 'Lagos Nights', artist_name: 'Dorian', page_slug: null }];
    expect(await readReleasePageUrl(fakeAdmin(rows), 'r1')).toBeNull();
    expect(rows[0].page_slug).toBeNull();
  });
});

describe('shouldAskAltlink', () => {
  it('asks once per link per 10 minutes', () => {
    const t0 = Date.parse('2026-12-20T10:00:00Z');
    expect(shouldAskAltlink('lnk_x', t0)).toBe(true);
    expect(shouldAskAltlink('lnk_x', t0 + 60_000)).toBe(false);
    expect(shouldAskAltlink('lnk_y', t0 + 60_000)).toBe(true);
    expect(shouldAskAltlink('lnk_x', t0 + 10 * 60_000)).toBe(true);
  });
});

