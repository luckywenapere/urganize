import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GOOGLE_VOICE_COPY, needsGoogleVoiceConsent } from './google-voice-consent';
import { hasGoogleVoiceConsent } from './google-voice-consent-server';
import type { Db } from './supabase/database';
import { postVoiceClip } from './voice-clip-client';
import { useGoogleVoiceStore } from '@/stores/useGoogleVoiceStore';

const REFUSAL = { error: 'x', code: 'google_voice_consent_required' };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

afterEach(() => vi.unstubAllGlobals());

describe('reading the answer on the server', () => {
  const db = (result: () => unknown) => {
    const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => result() };
    return { from: () => chain } as unknown as Db;
  };

  it('says yes only for a real yes', async () => {
    expect(await hasGoogleVoiceConsent(db(() => ({ data: { google_voice_consent_at: '2026-12-24T18:00:00Z' }, error: null })), 'u')).toBe(true);
    expect(await hasGoogleVoiceConsent(db(() => ({ data: { google_voice_consent_at: null }, error: null })), 'u')).toBe(false);
  });

  it('says no whenever it cannot tell', async () => {
    expect(await hasGoogleVoiceConsent(db(() => ({ data: null, error: null })), 'u')).toBe(false);
    expect(await hasGoogleVoiceConsent(db(() => ({ data: null, error: { code: '42703' } })), 'u')).toBe(false);
    expect(await hasGoogleVoiceConsent(db(() => { throw new Error('down'); }), 'u')).toBe(false);
  });
});

describe('asking in the browser', () => {
  const form = new FormData();

  it('sends the same recording again after a yes', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(json(409, REFUSAL)).mockResolvedValueOnce(json(200, { text: 'hi' }));
    vi.stubGlobal('fetch', fetchMock);
    const sent = postVoiceClip('/x', 't', form);
    await vi.waitFor(() => expect(useGoogleVoiceStore.getState().open).toBe(true));
    useGoogleVoiceStore.getState().answer(true);
    expect((await sent).status).toBe(200);
    expect(fetchMock.mock.calls.map(([, init]) => init.body)).toEqual([form, form]);
  });

  it('sends nothing more after a no, and hands back a sentence to show', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(409, REFUSAL));
    vi.stubGlobal('fetch', fetchMock);
    const sent = postVoiceClip('/x', 't', form);
    await vi.waitFor(() => expect(useGoogleVoiceStore.getState().open).toBe(true));
    useGoogleVoiceStore.getState().answer(false);
    expect(await (await sent).json()).toEqual(REFUSAL);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('asks nothing for any other answer', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(502, { error: 'x' })));
    expect((await postVoiceClip('/x', 't', form)).status).toBe(502);
    expect(useGoogleVoiceStore.getState().open).toBe(false);
    expect(needsGoogleVoiceConsent(403, REFUSAL)).toBe(false);
  });
});

it('names both companies, so the yes is an informed one', () => {
  const text = GOOGLE_VOICE_COPY.body.join(' ');
  for (const name of ['OpenAI', 'Google', 'RodiumAi']) expect(text).toContain(name);
});

it.each([
  'app/api/urgans/transcribe/route.ts',
  'app/api/releases/[releaseId]/ideas/transcribe/route.ts',
  'app/api/notes/import/voice/route.ts',
])('%s reads the signed-in person\'s own answer and passes the code on', (path) => {
  const source = readFileSync(join(__dirname, '..', path), 'utf8');
  expect(source).toContain('hasGoogleVoiceConsent(adminClient, auth.user.id)');
  expect(source).toContain('transcriptionFailureBody(result)');
});

// The question promises "you can change this any time in Settings". Settings is
// drawn twice (the pop-up, and the rows on the Account page and the phone), and
// the first version of this was missing from the one people use.
it.each(['components/settings/segments/UrgansSegment.tsx', 'components/shell/swipe/SettingsRows.tsx'])(
  '%s has the switch that takes the yes back',
  (path) => {
    expect(readFileSync(join(__dirname, '..', path), 'utf8')).toContain('<GoogleVoiceSection />');
  }
);
