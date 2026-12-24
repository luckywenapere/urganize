import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installHooks } from '../../../scripts/install-hooks.mjs';

// The pre-push check has to be the hook git really uses, in every worktree
// (#1780). Everything here is a throwaway repository in the temp folder. The
// GIT_ variables are dropped because these tests also run inside the pre-push
// hook, where GIT_DIR points at the real one.
const env: NodeJS.ProcessEnv = {
  NODE_ENV: process.env.NODE_ENV,
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))),
  GIT_AUTHOR_NAME: 't',
  GIT_AUTHOR_EMAIL: 't@example.com',
  GIT_COMMITTER_NAME: 't',
  GIT_COMMITTER_EMAIL: 't@example.com',
};
let base: string;
let main: string;
let tree: string;
const git = (folder: string, ...args: string[]) =>
  execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const hooksPath = (folder: string) => git(folder, 'config', '--get', 'core.hooksPath');

beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), 'install-hooks-test-'));
  main = join(base, 'main');
  tree = join(base, 'tree');
  mkdirSync(main);
  git(main, 'init', '-q');
  mkdirSync(join(main, '.githooks'));
  writeFileSync(join(main, '.githooks', 'pre-commit'), '#!/bin/sh\ntouch "$(git rev-parse --show-toplevel)/ran"\n', { mode: 0o755 });
  git(main, 'add', '.');
  git(main, 'commit', '-q', '-m', 'first');
  git(main, 'worktree', 'add', '-q', tree);
});
afterEach(() => rmSync(base, { recursive: true, force: true }));

describe('installing the pre-push check', () => {
  it('sets it for the main folder and its worktrees', () => {
    expect(installHooks(main)).toBe(true);
    expect(hooksPath(main)).toBe('.githooks');
    expect(hooksPath(tree)).toBe('.githooks');
  });

  it("beats a worktree's own setting that points at a missing folder", () => {
    git(main, 'config', 'extensions.worktreeConfig', 'true');
    git(tree, 'config', '--worktree', 'core.hooksPath', join(base, 'gone', '.githooks'));
    git(tree, 'commit', '-q', '--allow-empty', '-m', 'skips the hook');
    expect(existsSync(join(tree, 'ran'))).toBe(false);

    expect(installHooks(tree)).toBe(true);
    expect(hooksPath(tree)).toBe('.githooks');
    git(tree, 'commit', '-q', '--allow-empty', '-m', 'runs the hook');
    expect(existsSync(join(tree, 'ran'))).toBe(true);
  });

  it('is safe to run twice, and when the setting is there twice', () => {
    git(main, 'config', '--add', 'core.hooksPath', 'a');
    git(main, 'config', '--add', 'core.hooksPath', 'b');
    expect(installHooks(main)).toBe(true);
    expect(installHooks(main)).toBe(true);
    expect(git(main, 'config', '--get-all', 'core.hooksPath')).toBe('.githooks');
  });
});
