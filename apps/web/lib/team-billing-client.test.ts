import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getSession = vi.fn();
vi.mock('./supabase/client', () => ({ supabase: { auth: { getSession: () => getSession() } } }));

import { explainMissingTeamAccess } from './team-billing-client';

const fetchMock = vi.fn();

beforeEach(() => {
  getSession.mockResolvedValue({ data: { session: { access_token: 'token' } } });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const answer = (body: unknown, ok = true) => ({ ok, json: async () => body });

describe('explainMissingTeamAccess (#1722)', () => {
  it('reads a free pass from the allowlisted answer', async () => {
    fetchMock.mockResolvedValue(answer({ hasAccess: true, allowlisted: true }));
    await expect(explainMissingTeamAccess()).resolves.toBe('free_access');
  });

  it('says failed when the request fails', async () => {
    fetchMock.mockResolvedValue(answer({}, false));
    await expect(explainMissingTeamAccess()).resolves.toBe('failed');
  });

  it('says failed when the network throws', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(explainMissingTeamAccess()).resolves.toBe('failed');
  });

  it('says failed with no session', async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    await expect(explainMissingTeamAccess()).resolves.toBe('failed');
  });

  it('says failed when this answer has a team the first lookup missed', async () => {
    fetchMock.mockResolvedValue(answer({ hasAccess: false, teamAccess: { hasAccess: false } }));
    await expect(explainMissingTeamAccess()).resolves.toBe('failed');
  });

  it('says none for an ordinary answer with no team', async () => {
    fetchMock.mockResolvedValue(answer({ hasAccess: false }));
    await expect(explainMissingTeamAccess()).resolves.toBe('none');
  });
});
