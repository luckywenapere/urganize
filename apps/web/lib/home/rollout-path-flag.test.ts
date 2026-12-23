import { afterEach, describe, expect, it, vi } from 'vitest';

async function load() {
  vi.resetModules();
  return import('./rollout-path-flag');
}

describe('isRolloutPathEnabled', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is on when the switch is not set', async () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_ROLLOUT_PATH', '');
    expect((await load()).isRolloutPathEnabled()).toBe(true);
  });

  it('is off only when the switch says false', async () => {
    vi.stubEnv('NEXT_PUBLIC_FEATURE_ROLLOUT_PATH', 'false');
    expect((await load()).isRolloutPathEnabled()).toBe(false);
  });
});
