#!/usr/bin/env node
// pnpm check: every gate main must pass, in one command (#1587).
//
// Runs the product app's tests, lint and types, plus the marketing site's lint
// and types, and prints only what failed. The checks run one after another
// (#1646): run side by side on a laptop that other work is also using, the
// tests timed out or never started a worker, so pushes failed on time, never
// on an assertion (#1623 moved only the tests apart; that was not enough).
// Lint and types go first because they are quick; each result prints as it
// finishes. --parallel runs lint and types side by side again, tests still
// last, for a machine with room to spare. Exit 0 means main may receive this
// code. The pre-push hook (.githooks/pre-push) runs it before
// every push, and the product's Vercel build runs the same tests again
// (apps/web/turbo.json), so a red main cannot go live either way.
//
//   pnpm check            everything
//   pnpm check --only=web-test,web-lint   a subset, by name
//   pnpm check --parallel                 lint and types side by side, then tests
//
// Lint remembers each file's answer and looks only at what changed since the
// last check here (scripts/lint-cache.mjs); the first check in a folder still
// reads everything.
//
// Only one check runs on a machine at a time (#1668, scripts/check-lock.mjs):
// a second one waits and says which folder it is waiting for.

import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { takeCheckLock } from './check-lock.mjs';
import { lintCacheArgs } from './lint-cache.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export const CHECKS = [
  // `alone`: always runs last, with the machine to itself, even with --parallel.
  // `cached`: ESLint skips the files it has already passed (scripts/lint-cache.mjs).
  { name: 'web-test', cwd: 'apps/web', cmd: ['pnpm', 'exec', 'vitest', 'run', '--reporter=dot'], alone: true },
  { name: 'web-lint', cwd: 'apps/web', cmd: ['pnpm', 'exec', 'eslint', '.', '--quiet'], cached: true },
  { name: 'web-types', cwd: 'apps/web', cmd: ['pnpm', 'exec', 'tsc', '--noEmit'] },
  { name: 'homepage-lint', cwd: 'apps/homepage', cmd: ['pnpm', 'exec', 'eslint', '.', '--quiet'], cached: true },
  { name: 'homepage-types', cwd: 'apps/homepage', cmd: ['pnpm', 'exec', 'tsc', '--noEmit'] },
];

function run(check) {
  const started = Date.now();
  return new Promise((resolve) => {
    // Worked out here, after any wait for another check, so it sees today's files.
    const cmd = check.cached ? [...check.cmd, ...lintCacheArgs(root, check.cwd)] : check.cmd;
    const child = spawn(cmd[0], cmd.slice(1), {
      cwd: join(root, check.cwd),
      env: { ...process.env, FORCE_COLOR: '0' },
      shell: process.platform === 'win32',
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', (error) => resolve({ ...check, ok: false, output: String(error), seconds: 0 }));
    child.on('close', (code) =>
      resolve({ ...check, ok: code === 0, output, seconds: Math.round((Date.now() - started) / 1000) })
    );
  });
}

/** The lines worth reading from a failed check: failures, not the progress dots. */
function failureLines(output) {
  const lines = output.split('\n').filter((line) => line.trim() && !/^[·.\s]+$/.test(line));
  return lines.slice(-60).join('\n');
}

const only = process.argv.find((arg) => arg.startsWith('--only='))?.slice('--only='.length).split(',');
const selected = only ? CHECKS.filter((check) => only.includes(check.name)) : CHECKS;
if (only && selected.length !== only.length) {
  console.error(`Unknown check. Known: ${CHECKS.map((check) => check.name).join(', ')}`);
  process.exit(2);
}

// One check at a time on this machine, whichever folder it runs from (#1668).
await takeCheckLock({ folder: root });
console.log(`Checking: ${selected.map((check) => check.name).join(', ')}`);
const parallel = process.argv.includes('--parallel');
const report = (result) => {
  console.log(`${result.ok ? 'pass' : 'FAIL'}  ${result.name}  ${result.seconds}s`);
  return result;
};
const first = selected.filter((check) => !check.alone);
const results = [];
if (parallel) results.push(...(await Promise.all(first.map((check) => run(check).then(report)))));
else for (const check of first) results.push(report(await run(check)));
for (const check of selected.filter((item) => item.alone)) results.push(report(await run(check)));
const failed = results.filter((result) => !result.ok);

for (const result of failed) {
  console.log(`\n---- ${result.name} FAILED (${result.cwd}: ${result.cmd.join(' ')}) ----`);
  console.log(failureLines(result.output));
}
console.log('');
for (const result of results) console.log(`${result.ok ? 'pass' : 'FAIL'}  ${result.name}  ${result.seconds}s`);

if (failed.length) {
  console.log(`\n${failed.length} check(s) failed. Fix them; do not skip, loosen or delete a test to get green.`);
  process.exit(1);
}
console.log('\nAll checks pass.');
