#!/usr/bin/env node
// Points git at .githooks, so the pre-push check runs (#1587, #1780).
//
// Run by `pnpm install` (the root prepare script) and by the session hook in
// .claude/settings.json. A worktree can hold its own core.hooksPath, which
// beats the shared one. One pointed at a folder that did not exist, and git
// skips a missing hook without a word, so a push went out unchecked. So after
// writing the shared setting, look at what git will really use here, and put
// the worktree's own setting right too when it disagrees.

import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HOOKS_PATH = '.githooks';

export function installHooks(folder) {
  // Inside a hook git sets GIT_DIR, which would send these to another repository.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  const git = (...args) =>
    execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const inUse = () => git('config', '--get', 'core.hooksPath');

  // --replace-all: a plain set refuses when the key is there twice.
  git('config', '--local', '--replace-all', 'core.hooksPath', HOOKS_PATH);
  if (inUse() !== HOOKS_PATH) git('config', '--worktree', '--replace-all', 'core.hooksPath', HOOKS_PATH);
  return inUse() === HOOKS_PATH;
}

const self = fileURLToPath(import.meta.url);
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(self)) {
  let ok = false;
  try {
    ok = installHooks(join(dirname(self), '..'));
  } catch {
    // No git here, or not a repository (the Vercel build): nothing to install.
    process.exit(0);
  }
  if (!ok) console.warn('The pre-push check is not installed here: something else sets core.hooksPath.');
}
