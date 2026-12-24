import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { requestTranscription as request, transcriptionFailureBody } from './voice-transcribe-server';

// The speech service answered 502 for the one model we used, every time, and
// the microphone was dead with it (#1724). A failed model is now followed by
// the next one, inside the same time budget.

const FIRST = 'openai/gpt-4o-mini-transcribe';
const config = { apiKey: 'rd_sk_secret', model: FIRST, baseURL: 'https://gateway.test/v1' };
const clip = () => new File(['sound'], 'voice.webm', { type: 'audio/webm' });

const ok = (text: string) => new Response(JSON.stringify({ text }), { status: 200 });
const fail = (status: number, body: unknown = { error: { code: 'provider_unavailable', message: 'refused' } }) =>
  new Response(JSON.stringify(body), { status });

const GOOGLE = 'google/gemini-3.5-transcribe';
/** Somebody who agreed to Google, unless a test says otherwise. */
const requestTranscription = (input: Omit<Parameters<typeof request>[0], 'mayUseGoogle'>, agreed = true) =>
  request({ ...input, mayUseGoogle: async () => agreed });

let fetchMock: ReturnType<typeof vi.fn>;
let logged: string[];
const modelsAsked = () => fetchMock.mock.calls.map(([, init]) => ((init as RequestInit).body as FormData).get('model'));

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  logged = [];
  vi.spyOn(console, 'error').mockImplementation((...args) => void logged.push(args.join(' ')));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('requestTranscription', () => {
  it('asks only the configured model when it answers, and says which one it was', async () => {
    fetchMock.mockResolvedValueOnce(ok('hello'));
    expect(await requestTranscription({ config, file: clip() })).toMatchObject({ ok: true, text: 'hello', model: FIRST });
    expect(modelsAsked()).toEqual([FIRST]);
  });

  it.each([502, 503, 504, 500, 429, 404, 400])('tries the next model after a %i', async (status) => {
    fetchMock.mockResolvedValueOnce(fail(status)).mockResolvedValueOnce(ok('hello'));
    const result = await requestTranscription({ config, file: clip() });
    expect(result).toMatchObject({ ok: true, text: 'hello', model: 'openai/gpt-transcribe' });
    expect(modelsAsked()).toEqual([FIRST, 'openai/gpt-transcribe']);
  });

  it('sends the whole clip and the hint to every model', async () => {
    fetchMock.mockResolvedValueOnce(fail(502)).mockResolvedValueOnce(ok('hello'));
    await requestTranscription({ config, file: clip(), hint: 'Dorian' });
    for (const [, init] of fetchMock.mock.calls) {
      const form = (init as RequestInit).body as FormData;
      expect((form.get('file') as File).size).toBe(5);
      expect(form.get('prompt')).toBe('Dorian');
    }
  });

  it('never asks one model twice, and answers 502 when every model fails', async () => {
    fetchMock.mockImplementation(async () => fail(502));
    expect(await requestTranscription({ config, file: clip() })).toMatchObject({ ok: false, status: 502 });
    const asked = modelsAsked();
    expect(asked.length).toBeGreaterThan(1);
    expect(new Set(asked).size).toBe(asked.length);
  });

  it('says busy when every model is rate limited', async () => {
    fetchMock.mockImplementation(async () => fail(429));
    expect(await requestTranscription({ config, file: clip() })).toMatchObject({ ok: false, status: 503 });
  });

  it.each([401, 402, 403, 413])('stops at a %i, which no other model can fix', async (status) => {
    fetchMock.mockImplementation(async () => fail(status));
    expect(await requestTranscription({ config, file: clip() })).toMatchObject({ ok: false, status: 502 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not ask another model about a silent clip', async () => {
    fetchMock.mockResolvedValueOnce(ok(''));
    expect(await requestTranscription({ config, file: clip() })).toMatchObject({ ok: false, status: 422 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('says it took too long when time runs out while the answer is being read', async () => {
    const cutOff = { ok: true, status: 200, text: () => Promise.reject(new DOMException('aborted', 'AbortError')) };
    fetchMock.mockResolvedValueOnce(cutOff as unknown as Response);
    expect(await requestTranscription({ config, file: clip() })).toMatchObject({ ok: false, status: 504 });
  });

  it('keeps every model inside one time budget', async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(async () => {
      vi.advanceTimersByTime(28_000);
      return fail(502);
    });
    expect(await requestTranscription({ config, file: clip(), timeoutMs: 30_000 })).toMatchObject({ ok: false, status: 502 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('logs which model failed and why, and never the key', async () => {
    fetchMock
      .mockResolvedValueOnce(fail(502, { error: { code: 'provider_unavailable', message: 'bad key rd_sk_secret' } }))
      .mockResolvedValueOnce(ok('hello'));
    await requestTranscription({ config, file: clip() });
    expect(logged.join('\n')).toContain(FIRST);
    expect(logged.join('\n')).toContain('502');
    expect(logged.join('\n')).toContain('provider_unavailable');
    expect(logged.join('\n')).not.toContain('rd_sk_secret');
  });
});

describe('the Google backup', () => {
  const openAiDown = () =>
    fetchMock.mockImplementation(async (_url: string, init: RequestInit) =>
      String((init.body as FormData).get('model')).startsWith('openai/') ? fail(502) : ok('hello')
    );

  it('is asked last, once every OpenAI model has failed', async () => {
    openAiDown();
    expect(await requestTranscription({ config, file: clip() })).toMatchObject({ ok: true, text: 'hello', model: GOOGLE });
    expect(modelsAsked()).toHaveLength(4);
    expect(modelsAsked().at(-1)).toBe(GOOGLE);
  });

  it('never hears a clip from somebody who has not agreed, and asks them instead', async () => {
    openAiDown();
    const result = await requestTranscription({ config, file: clip() }, false);
    expect(result).toMatchObject({ ok: false, status: 409, code: 'google_voice_consent_required' });
    expect(modelsAsked()).not.toContain(GOOGLE);
    if (!result.ok) expect(transcriptionFailureBody(result).code).toBe('google_voice_consent_required');
  });

  it('treats an unreadable answer as a no', async () => {
    openAiDown();
    const result = await request({ config, file: clip(), mayUseGoogle: () => Promise.reject(new Error('db down')) });
    expect(result).toMatchObject({ ok: false, status: 409 });
    expect(modelsAsked()).not.toContain(GOOGLE);
  });

  it('does not read the permission when OpenAI answers', async () => {
    fetchMock.mockResolvedValueOnce(ok('hello'));
    const mayUseGoogle = vi.fn(async () => true);
    await request({ config, file: clip(), mayUseGoogle });
    expect(mayUseGoogle).not.toHaveBeenCalled();
  });

  it('cannot be put first by the env var without permission', async () => {
    openAiDown();
    await requestTranscription({ config: { ...config, model: GOOGLE }, file: clip() }, false);
    expect(modelsAsked()).not.toContain(GOOGLE);
  });
});
