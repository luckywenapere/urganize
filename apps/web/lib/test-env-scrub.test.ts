import { describe, expect, it } from 'vitest';
import { isSystemEnvKey, scrubTestEnv, shouldScrubTestEnv } from './test-env-scrub';

describe('isSystemEnvKey', () => {
  it('keeps what the machine and the toolchain need', () => {
    for (const key of ['PATH', 'Path', 'HOME', 'TMPDIR', 'CI', 'NODE_ENV', 'NODE_OPTIONS', 'npm_config_user_agent', 'PNPM_HOME', 'TURBO_HASH', 'VITEST', 'VITEST_POOL_ID', 'LC_ALL']) {
      expect(isSystemEnvKey(key), key).toBe(true);
    }
  });

  it('treats every app setting as not the machine’s, whatever it is called', () => {
    for (const key of [
      'NEXT_PUBLIC_FEATURE_DIRECTORY',
      'NEXT_PUBLIC_APP_URL',
      'NEXT_PUBLIC_SUPABASE_URL',
      'AI_ROUTER',
      'AI_API_KEY',
      'CHAPPI_MODEL',
      'URGANS_STREAM',
      'PAYSTACK_SECRET_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
      'VERCEL',
      'VERCEL_ENV',
      'VERCEL_PROJECT_PRODUCTION_URL',
      'A_SETTING_ADDED_NEXT_WEEK',
    ]) {
      expect(isSystemEnvKey(key), key).toBe(false);
    }
  });
});

describe('shouldScrubTestEnv', () => {
  it('is on only where the machine says it is Vercel', () => {
    expect(shouldScrubTestEnv({ VERCEL: '1' })).toBe(true);
    expect(shouldScrubTestEnv({})).toBe(false);
    expect(shouldScrubTestEnv({ VERCEL: 'true' })).toBe(false);
    expect(shouldScrubTestEnv({ CI: 'true' })).toBe(false);
  });
});

describe('scrubTestEnv', () => {
  it('leaves a laptop alone, so opt-in suites keep their settings', () => {
    const env = { PATH: '/bin', NEXT_PUBLIC_FEATURE_DIRECTORY: 'true', RLS_TEST_URL: 'x' };
    expect(scrubTestEnv(env)).toEqual([]);
    expect(env).toEqual({ PATH: '/bin', NEXT_PUBLIC_FEATURE_DIRECTORY: 'true', RLS_TEST_URL: 'x' });
  });

  it('on a build machine removes app settings and keeps the machine’s', () => {
    const env: Record<string, string | undefined> = {
      VERCEL: '1',
      VERCEL_ENV: 'production',
      PATH: '/bin',
      NODE_ENV: 'test',
      NEXT_PUBLIC_FEATURE_DIRECTORY: 'true',
      AI_ROUTER: 'on',
      CHAPPI_MODEL: 'openai/gpt-4o-mini',
    };
    const removed = scrubTestEnv(env);
    expect(removed.sort()).toEqual(['AI_ROUTER', 'CHAPPI_MODEL', 'NEXT_PUBLIC_FEATURE_DIRECTORY', 'VERCEL', 'VERCEL_ENV']);
    expect(env).toEqual({ PATH: '/bin', NODE_ENV: 'test' });
  });
});
