import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lintCacheArgs, lintKey } from '../../../scripts/lint-cache.mjs';

// `pnpm check` lints only the files that changed. A remembered answer may only
// be reused while everything it depends on is the same; these hold that rule.
let root: string;
const put = (file: string, body = '') => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), body);
};
const key = (node?: string) => lintKey(root, 'apps/web', node);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'lint-cache-test-'));
  put('pnpm-lock.yaml', 'a');
  put('eslint.config.mjs', 'a');
  put('packages/config/eslint/next.mjs', 'a');
  put('apps/web/app/login/page.tsx', 'a');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('when a remembered lint answer still counts', () => {
  it('keeps its memory when only a source file changes (ESLint compares those itself)', () => {
    const before = key();
    put('apps/web/app/login/page.tsx', 'b');
    put('apps/web/lib/new.ts', 'b');
    expect(key()).toBe(before);
  });

  it.each([
    ['the lockfile', 'pnpm-lock.yaml'],
    ['the root ESLint config', 'eslint.config.mjs'],
    ['the shared ESLint config', 'packages/config/eslint/next.mjs'],
    ["the app's own ESLint config", 'apps/web/eslint.config.mjs'],
    ['a new page', 'apps/web/app/pricing/page.tsx'],
  ])('starts over after a change to %s', (_what, file) => {
    const before = key();
    put(file, 'changed');
    expect(key()).not.toBe(before);
  });

  it('starts over when a page is deleted or Node changes', () => {
    const before = key('v22.0.0');
    expect(key('v24.0.0')).not.toBe(before);
    rmSync(join(root, 'apps/web/app/login/page.tsx'));
    expect(key('v22.0.0')).not.toBe(before);
  });

  it('clears the folder of an old key and leaves everything else in the cache alone', () => {
    put('apps/web/node_modules/.cache/eslint-check-old/cache', 'x');
    put('apps/web/node_modules/.cache/other-tool/cache', 'x');
    const args = lintCacheArgs(root, 'apps/web');
    expect(existsSync(join(root, 'apps/web/node_modules/.cache/eslint-check-old'))).toBe(false);
    expect(existsSync(join(root, 'apps/web/node_modules/.cache/other-tool/cache'))).toBe(true);
    // By content: a rebase or a fresh checkout rewrites every file's time.
    expect(args.join(' ')).toBe(`--cache --cache-strategy content --cache-location node_modules/.cache/eslint-check-${key()}/cache`);
  });
});

describe('pnpm check', () => {
  const source = readFileSync(resolve(__dirname, '../../../scripts/check.mjs'), 'utf8');

  it('remembers both lint jobs, and nothing else', () => {
    const cached = source.split('\n').filter((line) => line.includes('cached: true'));
    expect(cached).toHaveLength(2);
    for (const line of cached) expect(line).toContain("'eslint', '.', '--quiet'");
  });
});
