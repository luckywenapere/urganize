// One `pnpm check` at a time on this machine (#1668).
//
// #1646 runs one check's jobs one after another, but several sessions pushing
// at once still ran their checks side by side, and the laptop sat at 100%
// until tests timed out with nothing actually wrong. So a check takes a lock
// in the machine's temp folder before it starts and waits while another check
// holds it. A lock whose check has died (its process is gone, or it is older
// than LOCK_MAX_AGE_MS) is taken over.
//
// The one that has waited longest goes next. Each waiting check keeps a ticket
// file beside the lock, named by when it asked, and only the oldest live ticket
// may take the lock. Before this, whoever looked first when the lock freed got
// it, and one push was passed three times in 90 minutes (23 Dec 2026). A waiter
// rewrites its ticket on every look, so a ticket nobody has touched for
// TICKET_STALE_MS, or whose process is gone, holds nobody up.

import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const LOCK_DIR = join(tmpdir(), 'urganize-check.lock');
export const LOCK_MAX_AGE_MS = 2 * 60 * 60 * 1000;
const POLL_MS = 5_000;
export const TICKET_STALE_MS = 2 * 60 * 1000;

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

const queueDir = (dir) => `${dir}.queue`;
const ticketPath = (dir, ticket) => join(queueDir(dir), `${ticket.queued}-${ticket.pid}`);

/** Says "still waiting". Written on every look; the name alone holds the order. */
export function writeTicket(dir, ticket) {
  try {
    mkdirSync(queueDir(dir), { recursive: true });
    writeFileSync(ticketPath(dir, ticket), '');
  } catch {
    // Windows can refuse for a moment. Without a ticket we take no turn, and
    // the next look tries again; a push must not fail over it.
  }
}

function removeTicket(dir, ticket) {
  try {
    rmSync(ticketPath(dir, ticket), { force: true });
  } catch {
    // It goes stale by itself.
  }
}

/** The checks still waiting, longest wait first. Clears tickets left by dead ones. */
export function readQueue(dir = LOCK_DIR, now = Date.now()) {
  let names;
  try {
    names = readdirSync(queueDir(dir));
  } catch {
    return [];
  }
  const live = [];
  for (const name of names) {
    const match = /^(\d+)-(\d+)$/.exec(name);
    if (!match) continue;
    const ticket = { queued: Number(match[1]), pid: Number(match[2]) };
    try {
      const fresh = now - statSync(join(queueDir(dir), name)).mtimeMs <= TICKET_STALE_MS;
      if (fresh && isAlive(ticket.pid)) live.push(ticket);
      else removeTicket(dir, ticket);
    } catch {
      // Taken away while we looked: that check has its turn or has gone.
    }
  }
  return live.sort((a, b) => a.queued - b.queued || a.pid - b.pid);
}

/** How many checks asked before this one. 0 means it is this one's turn. */
export function aheadOf(dir, ticket, now = Date.now()) {
  const index = readQueue(dir, now).findIndex((t) => t.pid === ticket.pid && t.queued === ticket.queued);
  // Our own ticket is always just written. If it is missing, take no turn yet.
  return index === -1 ? 1 : index;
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
export async function takeCheckLock({ dir = LOCK_DIR, folder = process.cwd(), log = console.log, pollMs = POLL_MS } = {}) {
  const ticket = { queued: Date.now(), pid: process.pid };
  const release = () => {
    removeTicket(dir, ticket);
    try {
      const holder = JSON.parse(readFileSync(join(dir, 'owner.json'), 'utf8'));
      if (holder.pid === process.pid) rmSync(dir, { recursive: true, force: true });
    } catch {
      // Already gone.
    }
  };
  // Set before the wait, so a push stopped while queued leaves the line.
  process.on('exit', release);
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(signal, () => {
      release();
      process.exit(130);
    });
  }
  let told = 0;
  for (;;) {
    writeTicket(dir, ticket);
    const ahead = aheadOf(dir, ticket);
    if (ahead === 0 && tryTake(dir, folder)) break;
    if (Date.now() - told >= 60_000) {
      const holder = readHolder(dir);
      const line = ahead ? ` ${ahead} more ahead of this one.` : ' This one is next.';
      log(`Waiting for the check in ${holder?.folder ?? 'another folder'} to finish, so the two do not slow each other down.${line}`);
      told = Date.now();
    }
    await new Promise((resolve) => setTimeout(resolve, pollMs));
  }
  removeTicket(dir, ticket);
  return release;
}
