import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// On Vercel, Turborepo hands a build only the env vars named in turbo.json
// (strict env mode). next.config.js runs at build time, so a variable it reads
// that turbo.json does not name is silently empty there. That is how
// MARKETING_ORIGIN was lost on 2026-12-19 (#1615): set in Vercel, missing from
// turbo.json, and urganize.co built with no marketing site behind it.

const ROOT = join(__dirname, '..', '..', '..');

// Read by next.config.js but deliberately not declared: Vercel system values,
// and the Sentry upload token, which has never been passed (a separate change).
const NOT_DECLARED = [/^VERCEL_/, /^SENTRY_AUTH_TOKEN$/];

function declared(): string[] {
  const turbo = JSON.parse(readFileSync(join(ROOT, 'turbo.json'), 'utf8'));
  return turbo.tasks.build.env as string[];
}

function matches(name: string, pattern: string): boolean {
  return pattern.endsWith('*') ? name.startsWith(pattern.slice(0, -1)) : name === pattern;
}

describe('build env', () => {
  it('turbo.json passes every env var next.config.js reads at build time', () => {
    const config = readFileSync(join(ROOT, 'apps', 'web', 'next.config.js'), 'utf8');
    const read = [...new Set([...config.matchAll(/process\.env\.([A-Z0-9_]+)/g)].map((m) => m[1]))];
    expect(read).toContain('MARKETING_ORIGIN');
    const missing = read.filter(
      (name) => !NOT_DECLARED.some((re) => re.test(name)) && !declared().some((p) => matches(name, p)),
    );
    expect(missing).toEqual([]);
  });
});
