import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { sale, status, setSaleStatus, saveSale } = vi.hoisted(() => ({
  sale: { current: null as { id: string; status: 'on' | 'off' } | null },
  status: { current: 'unverified' },
  setSaleStatus: vi.fn(async () => true),
  saveSale: vi.fn(async () => ({ ok: true, sale: { id: 's1', status: 'on' } })),
}));

vi.mock('../../_shared', () => ({
  readJson: (request: Request) => request.json(),
  songGate: async () => ({
    context: {
      admin: { from: () => ({ select: () => ({ eq: async () => ({ count: 1 }) }) }) },
      userId: 'u1',
      song: { id: 'song1', title: 'Honest', workspaceId: 'w1' },
    },
  }),
}));
vi.mock('@/lib/song-sales-server', () => ({
  loadPayoutState: async () => ({ state: 'none' }),
  loadSaleForSong: async () => sale.current,
  loadSalesSummary: async () => ({}),
  saveSale,
  setSaleStatus,
}));
vi.mock('@/lib/artist-verification-server', () => ({
  loadArtistLock: async () => ({ artistId: 'a1', artistName: 'Dorian', status: status.current }),
}));
vi.mock('@/lib/songs/server', () => ({ SONG_FILES_TABLE: 'song_files', songArtistId: async () => 'a1' }));

import { GET, PATCH, PUT } from './route';

const params = { params: Promise.resolve({ songId: 'song1' }) };
const send = (method: string, body?: unknown) =>
  new NextRequest('http://localhost/api/songs/song1/sale', { method, body: body ? JSON.stringify(body) : undefined });

beforeEach(() => {
  sale.current = null;
  status.current = 'unverified';
  setSaleStatus.mockClear();
  saveSale.mockClear();
});

describe('selling while the artist is not verified (#1853)', () => {
  it('waits for a new sale and for one the team stopped', async () => {
    for (const current of [null, { id: 's1', status: 'off' as const }]) {
      sale.current = current;
      const put = await PUT(send('PUT', { price: 1000 }), params);
      expect(put.status).toBe(403);
      expect((await put.json()).code).toBe('needs_verification');
    }
    expect((await PATCH(send('PATCH', { status: 'on' }), params)).status).toBe(403);
    expect(saveSale).not.toHaveBeenCalled();
    expect(setSaleStatus).not.toHaveBeenCalled();
  });

  it('lets a song on sale change its price, and stop', async () => {
    sale.current = { id: 's1', status: 'on' };
    expect((await PUT(send('PUT', { price: 1000 }), params)).status).toBe(200);
    expect((await PATCH(send('PATCH', { status: 'off' }), params)).status).toBe(200);
  });

  it('still shows the team what a stopped song sold', async () => {
    sale.current = { id: 's1', status: 'off' };
    expect((await (await GET(send('GET'), params)).json()).lock).toBeNull();
  });

  it('starts a stopped song again once the artist is verified', async () => {
    sale.current = { id: 's1', status: 'off' };
    status.current = 'verified';
    expect((await PATCH(send('PATCH', { status: 'on' }), params)).status).toBe(200);
  });
});
