#!/usr/bin/env node
// pnpm verify <flow> [more flows] [--phone|--desktop] [--keep] [--list] (#1594)
//
// Looks at a screen of the LOCAL app the way a person would, and keeps the
// evidence. For each flow (scripts/verify-flows.mjs) and each screen size it
// signs in as a seeded account, opens the page, and saves to .verify/<flow>/:
//
//   phone.png, desktop.png   full-page screenshots
//   report.json              console errors, page errors, failed requests
//
// It exits 1 when a page threw, logged a console error, or got a server error.
//
// Local only: it refuses any address that is not this machine, and it starts
// the app with scripts/dev-local.mjs, which refuses a Supabase that is not
// local. The database must be up (pnpm db:local:start, then pnpm db:local:reset
// once). If nothing answers on the port, it starts the app itself and stops it
// at the end (--keep leaves it running).

import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, openSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FLOWS, SEED, SEED_ACCOUNTS } from './verify-flows.mjs';
import { VIEWPORTS, checkFlows, isFailedResponse, isIgnoredConsole, isLocalBase, parseArgs, verdict } from './verify-lib.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, '.verify');
const DB_CONTAINER = 'supabase_db_urganize-local';
const START_TIMEOUT_MS = 5 * 60_000;
const PAGE_TIMEOUT_MS = 90_000;

function fail(message) {
  console.error(`verify: ${message}`);
  process.exit(2);
}

function loadPlaywright() {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    fail(
      'Playwright is not installed here. Cloud sessions have it already. On your own machine:\n' +
        '  npm i -g playwright && npx playwright install chromium\n' +
        'then run pnpm verify again.'
    );
  }
}

function databaseIsUp() {
  const result = spawnSync('docker', ['ps', '--format', '{{.Names}}'], { encoding: 'utf8' });
  return result.status === 0 && result.stdout.split('\n').includes(DB_CONTAINER);
}

/** First column of the first row, from the LOCAL database container only. */
async function sql(query) {
  const result = spawnSync('docker', ['exec', DB_CONTAINER, 'psql', '-U', 'postgres', '-tAc', query], {
    encoding: 'utf8',
  });
  if (result.status !== 0) throw new Error(`SQL failed: ${result.stderr.trim()}`);
  const value = result.stdout.split('\n')[0]?.split('|')[0]?.trim();
  if (!value) throw new Error(`SQL returned nothing: ${query}`);
  return value;
}

async function answers(base) {
  try {
    const response = await fetch(`${base}/login`, { redirect: 'manual' });
    return response.status < 500;
  } catch {
    return false;
  }
}

async function ensureApp(base) {
  if (await answers(base)) return null;
  const port = new URL(base).port || '3100';
  mkdirSync(OUT, { recursive: true });
  const logPath = join(OUT, 'dev-server.log');
  const log = openSync(logPath, 'w');
  console.log(`verify: starting the local app on ${base} (log: ${relative(ROOT, logPath)})`);
  const child = spawn(process.execPath, [join(ROOT, 'scripts', 'dev-local.mjs')], {
    cwd: ROOT,
    env: { ...process.env, LOCAL_TEST_PORT: port },
    stdio: ['ignore', log, log],
    detached: process.platform !== 'win32',
  });
  const started = Date.now();
  while (Date.now() - started < START_TIMEOUT_MS) {
    if (child.exitCode !== null) fail(`the local app stopped while starting; see ${relative(ROOT, logPath)}`);
    if (await answers(base)) return child;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  await stopApp(child);
  fail(`the local app did not answer within ${START_TIMEOUT_MS / 60_000} minutes; see ${relative(ROOT, logPath)}`);
}

/**
 * Stop the app this run started, and wait for it to exit: a dev server killed
 * mid-write, or a second one starting over it, can leave a broken
 * apps/web/.next/dev/types/routes.d.ts, which fails pnpm check's type step.
 */
async function stopApp(child) {
  if (!child || child.exitCode !== null) return;
  const exited = new Promise((resolve) => child.once('exit', resolve));
  try {
    if (process.platform === 'win32') child.kill();
    else process.kill(-child.pid, 'SIGTERM');
  } catch {
    child.kill();
  }
  await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 15_000))]);
}

async function signIn(page, base, email) {
  await page.goto(`${base}/login`, { waitUntil: 'domcontentloaded', timeout: PAGE_TIMEOUT_MS });
  await page.waitForLoadState('networkidle', { timeout: PAGE_TIMEOUT_MS }).catch(() => {});
  // A field filled before React takes over the page is wiped, so fill until it sticks.
  const emailField = page.locator('input[type="email"]').first();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await emailField.fill(email);
    await page.waitForTimeout(400);
    if ((await emailField.inputValue()) === email) break;
  }
  const password = page.locator('input[type="password"]').first();
  if (!(await password.isVisible().catch(() => false))) {
    // The sign-in screen asks for the email first, then shows the password.
    await page.locator('button[type="submit"]').first().click();
    await password.waitFor({ state: 'visible', timeout: PAGE_TIMEOUT_MS });
  }
  await password.fill(SEED.password);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: PAGE_TIMEOUT_MS });
  // The app may redirect again once it has the session; let it land first.
  await page.waitForLoadState('networkidle', { timeout: PAGE_TIMEOUT_MS }).catch(() => {});
}

/** A client-side redirect still running can cancel a navigation; try again once. */
async function goto(page, url) {
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: PAGE_TIMEOUT_MS });
  } catch (error) {
    if (!/ERR_ABORTED|NS_BINDING_ABORTED|interrupted by another navigation/.test(String(error))) throw error;
    await page.waitForLoadState('networkidle', { timeout: PAGE_TIMEOUT_MS }).catch(() => {});
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: PAGE_TIMEOUT_MS });
  }
}

async function runOne(browser, base, name, flow, viewportName) {
  const report = { flow: name, viewport: viewportName, url: null, consoleErrors: [], pageErrors: [], failedRequests: [], error: null };
  // No service worker: its offline page replaces any load slower than 5 seconds,
  // which the first local compile often is, and that page logs no error (#1767).
  const context = await browser.newContext({
    viewport: VIEWPORTS[viewportName],
    ...VIEWPORTS[viewportName],
    serviceWorkers: 'block',
  });
  // Answer the cookie banner up front ("rejected", which loads nothing), so it
  // does not cover the screenshots. Same format as lib/consent.ts.
  await context.addInitScript(() => {
    window.localStorage.setItem('urganize.consent', JSON.stringify({ v: 1, choice: 'rejected', at: Date.now() - 1000 }));
  });
  const page = await context.newPage();
  page.on('console', (message) => {
    if (message.type() === 'error' && !isIgnoredConsole(message.text())) report.consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => report.pageErrors.push(String(error?.stack || error)));
  page.on('requestfailed', (request) => {
    const reason = request.failure()?.errorText ?? 'failed';
    // A navigation away cancels requests in flight; that is not a fault.
    if (!/ERR_ABORTED|NS_BINDING_ABORTED/.test(reason)) {
      report.failedRequests.push({ url: request.url(), status: null, reason });
    }
  });
  page.on('response', (response) => {
    if (isFailedResponse(response.status())) {
      report.failedRequests.push({ url: response.url(), status: response.status() });
    }
  });

  const dir = join(OUT, name);
  try {
    if (flow.account) await signIn(page, base, SEED_ACCOUNTS[flow.account]);
    const path = typeof flow.path === 'function' ? await flow.path({ sql }) : flow.path;
    await goto(page, `${base}${path}`);
    await page.waitForLoadState('networkidle', { timeout: PAGE_TIMEOUT_MS }).catch(() => {});
    // Phone and desktop layouts both sit in the page; only a visible match counts.
    if (flow.ready) await page.locator(flow.ready).locator('visible=true').first().waitFor({ timeout: PAGE_TIMEOUT_MS });
    if (flow.steps) await flow.steps(page);
    await page.waitForTimeout(500);
    report.url = page.url();
  } catch (error) {
    report.url = page.url();
    report.error = String(error?.message || error).split('\n')[0];
  }
  await page.screenshot({ path: join(dir, `${viewportName}.png`), fullPage: true }).catch(() => {});
  await context.close();
  return report;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.errors.length) fail(args.errors.join('; '));
  const problems = checkFlows(FLOWS, SEED_ACCOUNTS);
  if (problems.length) fail(`the flow map has problems:\n  ${problems.join('\n  ')}`);

  if (args.list || args.flows.length === 0) {
    console.log('Flows (pnpm verify <flow>):');
    for (const [name, flow] of Object.entries(FLOWS)) console.log(`  ${name.padEnd(16)} ${flow.description}`);
    process.exit(args.list ? 0 : 2);
  }
  const unknown = args.flows.filter((name) => !FLOWS[name]);
  if (unknown.length) fail(`unknown flow ${unknown.join(', ')}. Run pnpm verify --list`);
  if (!isLocalBase(args.base)) fail(`${args.base} is not this machine. verify only runs against the local app.`);
  if (!databaseIsUp()) {
    fail(`the local database is not running. Start it with pnpm db:local:start, then pnpm db:local:reset once.`);
  }

  const { chromium } = loadPlaywright();
  const server = await ensureApp(args.base);
  let browser = null;
  let allOk = true;
  try {
    browser = await chromium.launch();
    for (const name of args.flows) {
      const dir = join(OUT, name);
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      const reports = [];
      for (const viewportName of args.viewports) {
        const report = await runOne(browser, args.base, name, FLOWS[name], viewportName);
        const result = verdict(report);
        reports.push({ ...report, ok: result.ok, reasons: result.reasons });
        allOk &&= result.ok;
        const mark = result.ok ? 'ok  ' : 'FAIL';
        console.log(`${mark} ${name} ${viewportName}  ${relative(ROOT, join(dir, `${viewportName}.png`))}${result.ok ? '' : `  (${result.reasons.join(', ')})`}`);
      }
      writeFileSync(join(dir, 'report.json'), `${JSON.stringify(reports, null, 2)}\n`);
    }
  } finally {
    await browser?.close();
    if (!args.keep) await stopApp(server);
  }
  console.log(allOk ? 'verify: all flows passed' : 'verify: some flows failed; details in .verify/<flow>/report.json');
  process.exit(allOk ? 0 : 1);
}

main().catch((error) => fail(String(error?.stack || error)));
