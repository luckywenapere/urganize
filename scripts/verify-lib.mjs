// Pure parts of `pnpm verify` (#1594), kept apart so a test can import them
// without starting a browser or a server. See scripts/verify.mjs.

export const VIEWPORTS = {
  phone: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  desktop: { width: 1440, height: 900, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
};

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** `pnpm verify home rollout --phone --keep --base http://localhost:3100` */
export function parseArgs(argv) {
  const out = { flows: [], viewports: [], keep: false, list: false, base: 'http://localhost:3100', errors: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--') continue;
    if (arg === '--list') out.list = true;
    else if (arg === '--keep') out.keep = true;
    else if (arg === '--phone') out.viewports.push('phone');
    else if (arg === '--desktop') out.viewports.push('desktop');
    else if (arg === '--base') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) out.errors.push('--base needs a URL');
      else out.base = value.replace(/\/+$/, '');
      i += 1;
    } else if (arg.startsWith('--')) out.errors.push(`Unknown option ${arg}`);
    else out.flows.push(arg);
  }
  if (out.viewports.length === 0) out.viewports = ['phone', 'desktop'];
  return out;
}

/** Only this machine: the script signs in with seeded passwords and must never reach production. */
export function isLocalBase(base) {
  try {
    return LOCAL_HOSTS.has(new URL(base).hostname);
  } catch {
    return false;
  }
}

/** Problems with the flow map itself, so a typo fails in the test, not at run time. */
export function checkFlows(flows, accounts) {
  const problems = [];
  for (const [name, flow] of Object.entries(flows)) {
    if (!/^[a-z0-9-]+$/.test(name)) problems.push(`${name}: names are lowercase words and dashes`);
    if (typeof flow.description !== 'string' || !flow.description) problems.push(`${name}: no description`);
    if (flow.account !== null && !(flow.account in accounts)) problems.push(`${name}: unknown account ${flow.account}`);
    if (typeof flow.path === 'string') {
      if (!flow.path.startsWith('/')) problems.push(`${name}: path must start with /`);
    } else if (typeof flow.path !== 'function') problems.push(`${name}: path must be a string or a function`);
    if (flow.steps !== undefined && typeof flow.steps !== 'function') problems.push(`${name}: steps must be a function`);
  }
  return problems;
}

/** Requests worth reporting: anything that failed to load, or answered 400 or more. */
export function isFailedResponse(status) {
  return status >= 400;
}

/**
 * Noise from services the local app runs without on purpose (dev-local.mjs
 * blanks PostHog, Sentry, push and the like). Kept short and exact.
 */
const IGNORED_CONSOLE = [
  /Download the React DevTools/i,
  /\[HMR\]/,
  /\[Fast Refresh\]/,
  // The browser's echo of a 4xx response. The response itself is in
  // failedRequests already; a 5xx echo still counts (it is not matched here).
  /^Failed to load resource: the server responded with a status of 4\d\d\b/,
];

export function isIgnoredConsole(text) {
  return IGNORED_CONSOLE.some((pattern) => pattern.test(text));
}

/**
 * What makes a run fail: the page threw, logged an error, or got a server
 * error. A 4xx is reported but does not fail the run: signed-out checks and
 * flag-off routes answer 401 and 404 on purpose.
 */
export function verdict(report) {
  const reasons = [];
  if (report.pageErrors.length) reasons.push(`${report.pageErrors.length} page error(s)`);
  if (report.consoleErrors.length) reasons.push(`${report.consoleErrors.length} console error(s)`);
  const serverErrors = report.failedRequests.filter((r) => r.status === null || r.status >= 500);
  if (serverErrors.length) reasons.push(`${serverErrors.length} request(s) failed or got a server error`);
  if (report.error) reasons.push(report.error);
  return { ok: reasons.length === 0, reasons };
}
