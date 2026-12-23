import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_LIVE_TRANSCRIBE_MODEL,
  DEFAULT_REALTIME_MODEL,
  DEFAULT_TRANSCRIBE_MODEL,
  DEFAULT_TTS_MODEL,
  TRANSCRIBE_BACKUP_MODELS,
  realtimeModelForUpstream,
  transcribeModelsFor,
} from './audio-models';
import { AUDIO_MODEL_PRICES, MODEL_PRICES } from '@/lib/credits/model-prices';
import { getTranscriptionConfig } from '@/lib/chappi/config';

afterEach(() => vi.unstubAllEnvs());

describe('the speech models', () => {
  it('defaults dictation to gpt-transcribe (founder call, 2026-10-11)', () => {
    expect(DEFAULT_TRANSCRIBE_MODEL).toBe('openai/gpt-transcribe');
  });

  it('prices every default speech model, and keeps them out of the chat price table', () => {
    for (const model of [...TRANSCRIBE_BACKUP_MODELS, DEFAULT_TRANSCRIBE_MODEL, DEFAULT_LIVE_TRANSCRIBE_MODEL, DEFAULT_TTS_MODEL, DEFAULT_REALTIME_MODEL]) {
      expect(AUDIO_MODEL_PRICES[model], model).toBeDefined();
      // A speech model priced as a chat model could be charged as a chat turn.
      expect(MODEL_PRICES[model], model).toBeUndefined();
    }
  });

  it('backs dictation up with other models, the configured one first and never twice', () => {
    for (const first of [...TRANSCRIBE_BACKUP_MODELS, 'someone/else']) {
      const models = transcribeModelsFor(first);
      expect(models[0]).toBe(first);
      expect(new Set(models).size).toBe(models.length);
      expect(models.length).toBeGreaterThan(1);
    }
  });

  // The permission people give (lib/ai-consent.ts) names OpenAI and nobody else
  // for what they say, so a backup must not send a voice to another company.
  it('keeps every backup with the company the permission text names', () => {
    for (const model of TRANSCRIBE_BACKUP_MODELS) expect(model).toMatch(/^openai\//);
  });

  it('names the realtime model the way each upstream expects it', () => {
    expect(realtimeModelForUpstream('openai/gpt-realtime-2.1-mini', true)).toBe('gpt-realtime-2.1-mini');
    expect(realtimeModelForUpstream('openai/gpt-realtime-2.1-mini', false)).toBe('openai/gpt-realtime-2.1-mini');
  });
});

describe('the transcription config', () => {
  it('uses gpt-transcribe when no model is set, so dictation works on the key alone', () => {
    vi.stubEnv('CHAPPI_API_KEY', 'test-key');
    vi.stubEnv('URGANS_TRANSCRIBE_MODEL', '');
    expect(getTranscriptionConfig()?.model).toBe('openai/gpt-transcribe');
  });

  it('still lets the env var override it', () => {
    vi.stubEnv('CHAPPI_API_KEY', 'test-key');
    vi.stubEnv('URGANS_TRANSCRIBE_MODEL', 'openai/gpt-4o-mini-transcribe');
    expect(getTranscriptionConfig()?.model).toBe('openai/gpt-4o-mini-transcribe');
  });

  it('is still off without a key', () => {
    vi.stubEnv('CHAPPI_API_KEY', '');
    expect(getTranscriptionConfig()).toBeNull();
  });
});
