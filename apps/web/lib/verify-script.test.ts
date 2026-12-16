import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { FLOWS, SEED, SEED_ACCOUNTS } from '../../../scripts/verify-flows.mjs';
import {
  checkFlows,
  isIgnoredConsole,
  isLocalBase,
  parseArgs,
  verdict,
} from '../../../scripts/verify-lib.mjs';

/**
 * `pnpm verify <flow>` (#1594, scripts/verify.mjs) drives the local app in a
 * browser. The browser part needs a running app and cannot run here; these are
 * its rules: which address it may reach, what fails a run, and a flow map that
 * matches the seed it signs in with.
 */

const seedSql = readFileSync(join(__dirname, '..', '..', '..', 'supabase', 'local', 'seed.sql'), 'utf8');

const emptyReport = () => ({ pageErrors: [], consoleErrors: [], failedRequests: [], error: null });

describe('verify arguments', () => {
  it('reads flows, sizes and options', () => {
    const args = parseArgs(['home', 'rollout', '--phone', '--keep', '--base', 'http://localhost:4000/']);
    expect(args.flows).toEqual(['home', 'rollout']);
    expect(args.viewports).toEqual(['phone']);
    expect(args.keep).toBe(true);
    expect(args.base).toBe('http://localhost:4000');
    expect(args.errors).toEqual([]);
  });

  it('checks both sizes unless told otherwise', () => {
    expect(parseArgs(['home']).viewports).toEqual(['phone', 'desktop']);
  });

  it('refuses an unknown option or a --base with no address', () => {
    expect(parseArgs(['--fast']).errors).toHaveLength(1);
    expect(parseArgs(['home', '--base']).errors).toHaveLength(1);
    expect(parseArgs(['--base', '--keep']).errors).toHaveLength(1);
  });
});

describe('verify only reaches this machine', () => {
  it('allows local addresses', () => {
    expect(isLocalBase('http://localhost:3100')).toBe(true);
    expect(isLocalBase('http://127.0.0.1:3100')).toBe(true);
  });

  it('refuses production and anything unreadable', () => {
    expect(isLocalBase('https://studio.urganize.app')).toBe(false);
    expect(isLocalBase('http://localhost.urganize.app')).toBe(false);
    expect(isLocalBase('not a url')).toBe(false);
  });
});

describe('what fails a run', () => {
  it('passes a clean page, and one with only 4xx responses', () => {
    expect(verdict(emptyReport()).ok).toBe(true);
    const report = { ...emptyReport(), failedRequests: [{ url: '/api/x', status: 404 }] };
    expect(verdict(report).ok).toBe(true);
  });

  it('fails on a page error, a console error, a server error, a dropped request or a step that broke', () => {
    expect(verdict({ ...emptyReport(), pageErrors: ['TypeError'] }).ok).toBe(false);
    expect(verdict({ ...emptyReport(), consoleErrors: ['boom'] }).ok).toBe(false);
    expect(verdict({ ...emptyReport(), failedRequests: [{ url: '/api/x', status: 500 }] }).ok).toBe(false);
    expect(verdict({ ...emptyReport(), failedRequests: [{ url: '/api/x', status: null }] }).ok).toBe(false);
    expect(verdict({ ...emptyReport(), error: 'Timeout' }).ok).toBe(false);
  });

  it("ignores the browser's echo of a 4xx, but not of a 5xx", () => {
    expect(isIgnoredConsole('Failed to load resource: the server responded with a status of 404 (Not Found)')).toBe(true);
    expect(isIgnoredConsole('Failed to load resource: the server responded with a status of 500 (Internal Server Error)')).toBe(false);
    expect(isIgnoredConsole('Uncaught TypeError: x is undefined')).toBe(false);
  });
});

describe('the flow map', () => {
  it('has no problems', () => {
    expect(checkFlows(FLOWS, SEED_ACCOUNTS)).toEqual([]);
  });

  it('catches a broken entry', () => {
    const broken = { 'Bad Name': { description: '', account: 'nobody', path: 'dashboard' } };
    expect(checkFlows(broken, SEED_ACCOUNTS)).toHaveLength(4);
  });

  it('signs in only with accounts and ids the local seed creates', () => {
    expect(seedSql).toContain(SEED.password);
    for (const email of Object.values(SEED_ACCOUNTS)) expect(seedSql).toContain(email);
    for (const id of [SEED.workspaceId, SEED.artistId, SEED.releaseId]) expect(seedSql).toContain(id);
  });
});
