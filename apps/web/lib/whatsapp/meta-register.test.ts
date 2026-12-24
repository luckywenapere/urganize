import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registrationPin, sendViaMeta } from './meta';

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const notRegistered = () => reply(400, { error: { message: '(#133010) Account not registered', code: 133010 } });
const sent = () => reply(200, { messages: [{ id: 'wamid.1' }] });

let fetchMock: ReturnType<typeof vi.fn>;
const urls = () => fetchMock.mock.calls.map((call) => String(call[0]).replace(/^.*\/v[\d.]+\//, ''));

beforeEach(() => {
  vi.stubEnv('WHATSAPP_META_TOKEN', 'token');
  vi.stubEnv('WHATSAPP_META_PHONE_NUMBER_ID', '111');
  vi.stubEnv('WHATSAPP_META_APP_SECRET', 'secret');
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('switching the test number on', () => {
  it('registers the test number, then sends once more', async () => {
    fetchMock
      .mockResolvedValueOnce(notRegistered())
      .mockResolvedValueOnce(reply(200, { verified_name: 'Test Number' }))
      .mockResolvedValueOnce(reply(200, { success: true }))
      .mockResolvedValueOnce(sent());
    expect(await sendViaMeta({})).toEqual({ ok: true, sid: 'wamid.1' });
    expect(urls()).toEqual(['111/messages', '111?fields=verified_name', '111/register', '111/messages']);
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({
      messaging_product: 'whatsapp',
      pin: registrationPin('111', 'secret'),
    });
  });

  it('never registers a real number', async () => {
    fetchMock.mockResolvedValueOnce(notRegistered()).mockResolvedValueOnce(reply(200, { verified_name: 'Urganize' }));
    const result = await sendViaMeta({});
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining('not the test number') });
    expect(urls()).not.toContain('111/register');
  });

  it('leaves every other error alone', async () => {
    fetchMock.mockResolvedValueOnce(reply(400, { error: { message: 'Bad template', code: 132001 } }));
    expect(await sendViaMeta({})).toEqual({ ok: false, error: 'Bad template (132001)' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('gives up after one retry', async () => {
    fetchMock
      .mockResolvedValueOnce(notRegistered())
      .mockResolvedValueOnce(reply(200, { verified_name: 'Test Number' }))
      .mockResolvedValueOnce(reply(200, { success: true }))
      .mockResolvedValueOnce(notRegistered());
    expect(await sendViaMeta({})).toMatchObject({ ok: false });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});

describe('registrationPin', () => {
  it('is six digits and stays the same for one number', () => {
    const pin = registrationPin('111', 'secret');
    expect(pin).toMatch(/^\d{6}$/);
    expect(registrationPin('111', 'secret')).toBe(pin);
    expect(registrationPin('222', 'secret')).not.toBe(pin);
  });
});
