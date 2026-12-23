import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { aheadOf, readQueue, TICKET_STALE_MS, writeTicket } from '../../../scripts/check-lock.mjs';

// The queue in front of `pnpm check`: the check that has waited longest goes
// next. Everything here uses its own temp folder, never the machine's real lock.
let base: string;
let dir: string;
const script = pathToFileURL(resolve(__dirname, '../../../scripts/check-lock.mjs')).href;
const LIVE = process.pid;
const OTHER_LIVE = process.ppid;
const DEAD = 2 ** 30;

beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), 'check-lock-test-'));
  dir = join(base, 'lock');
});
afterEach(() => rmSync(base, { recursive: true, force: true }));

describe('the queue order', () => {
  it('puts the longest wait first, whatever order they were written in', () => {
    writeTicket(dir, { queued: 2_000, pid: LIVE });
    writeTicket(dir, { queued: 900, pid: OTHER_LIVE });
    expect(readQueue(dir).map((t) => t.queued)).toEqual([900, 2_000]);
    expect(aheadOf(dir, { queued: 900, pid: OTHER_LIVE })).toBe(0);
    expect(aheadOf(dir, { queued: 2_000, pid: LIVE })).toBe(1);
  });

  it('skips and clears the ticket of a check that has died', () => {
    writeTicket(dir, { queued: 1, pid: DEAD });
    writeTicket(dir, { queued: 2, pid: LIVE });
    expect(aheadOf(dir, { queued: 2, pid: LIVE })).toBe(0);
    expect(readdirSync(`${dir}.queue`)).toEqual([`2-${LIVE}`]);
  });

  it('skips a ticket nobody has touched, even if its process number is in use again', () => {
    writeTicket(dir, { queued: 1, pid: OTHER_LIVE });
    const old = (Date.now() - TICKET_STALE_MS - 5_000) / 1000;
    utimesSync(join(`${dir}.queue`, `1-${OTHER_LIVE}`), old, old);
    writeTicket(dir, { queued: 2, pid: LIVE });
    expect(aheadOf(dir, { queued: 2, pid: LIVE })).toBe(0);
  });

  it('takes no turn when its own ticket is missing', () => {
    expect(aheadOf(dir, { queued: 5, pid: LIVE })).toBe(1);
  });
});

describe('real checks waiting in line', () => {
  it('run in the order they asked, and leave nothing behind', async () => {
    const out = join(base, 'order.txt');
    writeFileSync(out, '');
    mkdirSync(dir);
    writeFileSync(join(dir, 'owner.json'), JSON.stringify({ pid: LIVE, started: Date.now(), folder: 'holder' }));

    // The first to ask looks least often, so without the queue it would lose.
    const start = (name: string, pollMs: number) => {
      const code = `
        import { appendFileSync } from 'node:fs';
        import { takeCheckLock } from ${JSON.stringify(script)};
        await takeCheckLock({ dir: ${JSON.stringify(dir)}, folder: '${name}', log: () => {}, pollMs: ${pollMs} });
        appendFileSync(${JSON.stringify(out)}, '${name} ');
        process.exit(0);`;
      const child = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'ignore', 'inherit'] });
      return new Promise<number | null>((done) => child.on('close', done));
    };
    const waitFor = async (test: () => boolean) => {
      while (!test()) await new Promise((r) => setTimeout(r, 20));
    };
    const queued = () => (existsSync(`${dir}.queue`) ? readdirSync(`${dir}.queue`).length : 0);

    const exits: Promise<number | null>[] = [];
    for (const [name, pollMs] of [['first', 700], ['second', 40], ['third', 20]] as const) {
      exits.push(start(name, pollMs));
      const want = exits.length;
      await waitFor(() => queued() === want);
    }
    rmSync(dir, { recursive: true, force: true });

    expect(await Promise.all(exits)).toEqual([0, 0, 0]);
    expect(readFileSync(out, 'utf8').trim()).toBe('first second third');
    expect(queued()).toBe(0);
    expect(existsSync(dir)).toBe(false);
  }, 60_000);
});
