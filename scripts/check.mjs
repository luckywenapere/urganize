#!/usr/bin/env node
// pnpm check: every gate main must pass, in one command (#1587).
//
// Runs the product app's tests, lint and types, plus the marketing site's lint
// and types, and prints only what failed. Lint and types run side by side; the
// tests run after them, on their own (#1623): run alongside four other
// processes on a laptop, the guard tests that read every source file went past
// even a 30 second limit, so pushes failed on time, never on an assertion. Exit 0 means main may
// receive this code. The pre-push hook (.githooks/pre-push) runs it before
// every push, and the product's Vercel build runs the same tests again
// (apps/web/turbo.json), so a red main cannot go live either way.
//
//   pnpm check            everything
//   pnpm check --only=web-test,web-lint   a subset, by name

import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export const CHECKS = [
  // `alone`: waits for the other checks, then runs with the machine to itself.
  { name: 'web-test', cwd: 'apps/web', cmd: ['pnpm', 'exec', 'vitest', 'run', '--reporter=dot'], alone: true },
  { name: 'web-lint', cwd: 'apps/web', cmd: ['pnpm', 'exec', 'eslint', '.', '--quiet'] },
  { name: 'web-types', cwd: 'apps/web', cmd: ['pnpm', 'exec', 'tsc', '--noEmit'] },
  { name: 'homepage-lint', cwd: 'apps/homepage', cmd: ['pnpm', 'exec', 'eslint', '.', '--quiet'] },
  { name: 'homepage-types', cwd: 'apps/homepage', cmd: ['pnpm', 'exec', 'tsc', '--noEmit'] },
];

function run(check) {
  const started = Date.now();
  return new Promise((resolve) => {
    const child = spawn(check.cmd[0], check.cmd.slice(1), {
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

console.log(`Checking: ${selected.map((check) => check.name).join(', ')}`);
const together = await Promise.all(selected.filter((check) => !check.alone).map(run));
const alone = [];
for (const check of selected.filter((item) => item.alone)) alone.push(await run(check));
const results = [...alone, ...together];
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
