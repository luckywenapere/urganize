// One `pnpm check` at a time on this machine (#1668).
//
// #1646 runs one check's jobs one after another, but several sessions pushing
// at once still ran their checks side by side, and the laptop sat at 100%
// until tests timed out with nothing actually wrong. So a check takes a lock
// in the machine's temp folder before it starts and waits while another check
// holds it. A lock whose check has died (its process is gone, or it is older
// than LOCK_MAX_AGE_MS) is taken over.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const LOCK_DIR = join(tmpdir(), 'urganize-check.lock');
export const LOCK_MAX_AGE_MS = 2 * 60 * 60 * 1000;
const POLL_MS = 5_000;

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: the process exists but belongs to someone else.
    return error?.code === 'EPERM';
  }
}

/** Who holds the lock, or null when nobody does or the holder is gone. */
export function readHolder(dir = LOCK_DIR, now = Date.now()) {
  let holder;
  try {
    holder = JSON.parse(readFileSync(join(dir, 'owner.json'), 'utf8'));
  } catch {
    return null;
  }
  if (!holder?.pid || !isAlive(holder.pid) || now - holder.started > LOCK_MAX_AGE_MS) return null;
  return holder;
}

function tryTake(dir, folder) {
  try {
    mkdirSync(dir);
  } catch (error) {
    if (error?.code !== 'EEXIST') throw error;
    // Someone has the folder. If they are gone, clear it and try again once.
    if (readHolder(dir)) return false;
    rmSync(dir, { recursive: true, force: true });
    try {
      mkdirSync(dir);
    } catch {
      return false;
    }
  }
  writeFileSync(join(dir, 'owner.json'), JSON.stringify({ pid: process.pid, started: Date.now(), folder }));
  return true;
}

/** Waits until this process holds the lock, and frees it when the process exits. */
export async function takeCheckLock({ dir = LOCK_DIR, folder = process.cwd(), log = console.log } = {}) {
  let told = 0;
  while (!tryTake(dir, folder)) {
    const holder = readHolder(dir);
    if (Date.now() - told >= 60_000) {
      log(`Waiting for the check in ${holder?.folder ?? 'another folder'} to finish, so the two do not slow each other down.`);
      told = Date.now();
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  const release = () => {
    try {
      const holder = JSON.parse(readFileSync(join(dir, 'owner.json'), 'utf8'));
      if (holder.pid === process.pid) rmSync(dir, { recursive: true, force: true });
    } catch {
      // Already gone.
    }
  };
  process.on('exit', release);
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(signal, () => {
      release();
      process.exit(130);
    });
  }
  return release;
}
