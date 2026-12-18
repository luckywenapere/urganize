// The test run's environment on a build machine (#1602).
//
// Vercel puts the project's production settings into the build's environment:
// about eighty NEXT_PUBLIC_* flags plus AI_ROUTER, CHAPPI_MODEL and others.
// The tests are written for the state a laptop has, where none of them is
// set, and each test that needs a setting stubs it itself. So the first build
// that ran the suite (2026-12-17) failed nine files that pass everywhere else,
// and the app could not deploy.
//
// The fix is to start the suite from the laptop's state. On a build machine
// every variable is removed unless it belongs to the machine, not to the app.
// An allowlist, never a denylist: the app gains settings every week, and a
// denylist would be wrong again the next time one is added.

/** Names that belong to the machine or the toolchain, never to the app. */
const SYSTEM_KEYS = new Set([
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'SHELL',
  'PWD',
  'OLDPWD',
  'HOSTNAME',
  'TERM',
  'LANG',
  'LANGUAGE',
  'TZ',
  'TMPDIR',
  'TEMP',
  'TMP',
  'CI',
  'FORCE_COLOR',
  'NO_COLOR',
  'COLORTERM',
  'INIT_CWD',
  // Windows, so the rule reads the same wherever it is tried.
  'USERPROFILE',
  'APPDATA',
  'LOCALAPPDATA',
  'SYSTEMROOT',
  'WINDIR',
  'COMSPEC',
  'PATHEXT',
  'HOMEDRIVE',
  'HOMEPATH',
  'PROGRAMFILES',
  'PROGRAMDATA',
]);

/** Prefixes owned by Node, the package manager and the test runner. */
const SYSTEM_PREFIXES = ['NODE_', 'NPM_', 'PNPM_', 'COREPACK_', 'TURBO_', 'VITEST', 'VITE_', 'LC_'];

/** True when a variable is the machine's or the toolchain's, so it stays. */
export function isSystemEnvKey(key: string): boolean {
  const upper = key.toUpperCase();
  if (SYSTEM_KEYS.has(upper)) return true;
  return SYSTEM_PREFIXES.some((prefix) => upper.startsWith(prefix));
}

/**
 * A build machine is one that says it is Vercel. A laptop is left alone, so
 * the opt-in suites that need real settings (RLS_TEST_*, ROUTER_EVAL_*) keep
 * working there.
 */
export function shouldScrubTestEnv(env: Record<string, string | undefined>): boolean {
  return env.VERCEL === '1';
}

/**
 * Removes every app setting from `env` in place and returns the names removed.
 * Does nothing off a build machine.
 */
export function scrubTestEnv(env: Record<string, string | undefined>): string[] {
  if (!shouldScrubTestEnv(env)) return [];
  const removed: string[] = [];
  for (const key of Object.keys(env)) {
    if (isSystemEnvKey(key)) continue;
    delete env[key];
    removed.push(key);
  }
  return removed;
}
