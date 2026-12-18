import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { describe, expect, it } from 'vitest';

/**
 * One list of every feature flag (#1592): packages/config/feature-flags.json.
 *
 * Each entry says what a flag does when it is NOT set (`default`), which apps
 * read it, the file that holds its main read (`home`), and whether the build
 * forces it off as a cut feature (`cut`, which must match lib/cut-features.json).
 *
 * This test reads the real source of every app and package, so the list cannot
 * drift: a flag read in code but missing here fails, an entry no code reads any
 * more fails, and two files that disagree on what an unset flag means fail.
 *
 * It also holds turbo.json to the code: flags and Paystack plan codes are
 * covered by a pattern (so a new one is never left out of the build), and every
 * other name it lists must still be read somewhere.
 *
 * Adding a flag: read it as `process.env.NEXT_PUBLIC_FEATURE_X === 'true'`
 * (off unless set) or `!== 'false'` (on unless set), then add its line here.
 * The failure message prints the line to add.
 */

const REPO = join(__dirname, '..', '..', '..');
const SCAN_ROOTS = ['apps/web', 'apps/homepage', 'apps/mobile', 'packages'];
const SKIP_DIRS = new Set(['node_modules', '.next', 'dist', 'build', '.turbo', '.expo']);
const SOURCE = /\.(ts|tsx|js|jsx|mjs|cjs)$/;
const TEST_FILE = /\.(test|spec)\./;

type Default = 'on' | 'off';
type Entry = { default: Default; apps: string[]; home: string; cut?: true };

const registry: Record<string, Entry> = JSON.parse(
  readFileSync(join(REPO, 'packages', 'config', 'feature-flags.json'), 'utf8')
);
const cutFlags: Record<string, string> = JSON.parse(
  readFileSync(join(__dirname, 'cut-features.json'), 'utf8')
);
const turbo = JSON.parse(readFileSync(join(REPO, 'turbo.json'), 'utf8'));
const turboEnv: string[] = turbo.tasks.build.env;

function sourceFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (SKIP_DIRS.has(name)) continue;
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (SOURCE.test(name) && !TEST_FILE.test(name)) out.push(path);
    }
  };
  for (const root of SCAN_ROOTS) walk(join(REPO, root));
  return out;
}

/** The line without comments, so a flag named only in a comment does not count as read. */
function codeOnly(line: string): string {
  if (/^\s*(\/\/|\/?\*)/.test(line)) return '';
  return line.replace(/\{?\/\*.*?\*\/\}?/g, '').replace(/(^|\s)\/\/.*$/, '');
}

const FLAG = /NEXT_PUBLIC_FEATURE_[A-Z0-9_]*[A-Z0-9]\b/g;
/** The first `=== / !== 'true' | 'false'` after the flag, before another flag or && / ||. */
const COMPARISON = /^(?:(?!&&|\|\||NEXT_PUBLIC_FEATURE_).)*?(===|!==)\s*['"](true|false)['"]/;

/** What a comparison says an unset flag means: tested against 'false' means on unless set. */
function defaultFromComparison(rest: string): Default | null {
  const match = rest.match(COMPARISON);
  if (!match) return null;
  return match[2] === 'false' ? 'on' : 'off';
}

type Read = { file: string; line: number; default: Default | null };

function scanFlags(): Map<string, Read[]> {
  const reads = new Map<string, Read[]>();
  for (const path of sourceFiles()) {
    // Forward slashes on every machine: the registry is written that way, and
    // on Windows `relative` answers with backslashes, so every entry read as
    // a mismatch there (#1602).
    const file = relative(REPO, path).split('\\').join('/');
    readFileSync(path, 'utf8')
      .split('\n')
      .forEach((raw, index) => {
        const line = codeOnly(raw);
        for (const match of line.matchAll(FLAG)) {
          const rest = line.slice((match.index ?? 0) + match[0].length);
          const list = reads.get(match[0]) ?? [];
          list.push({ file, line: index + 1, default: defaultFromComparison(rest) });
          reads.set(match[0], list);
        }
      });
  }
  return reads;
}

const reads = scanFlags();
const appOf = (file: string) => file.split('/').slice(0, 2).join('/');

describe('the comparison reader', () => {
  it('reads the default an unset flag gets', () => {
    expect(defaultFromComparison(" === 'true'")).toBe('off');
    expect(defaultFromComparison(" !== 'true'")).toBe('off');
    expect(defaultFromComparison(" !== 'false'")).toBe('on');
    expect(defaultFromComparison(" === 'false'")).toBe('on');
    expect(defaultFromComparison(" ?? '').trim().toLowerCase() !== 'false'")).toBe('on');
    expect(defaultFromComparison(' === "true";')).toBe('off');
  });

  it('does not borrow the comparison of a different flag or clause', () => {
    expect(defaultFromComparison(" && other === 'true'")).toBeNull();
    expect(defaultFromComparison(" || NEXT_PUBLIC_FEATURE_B !== 'false'")).toBeNull();
    expect(defaultFromComparison(': process.env.NEXT_PUBLIC_FEATURE_A,')).toBeNull();
  });

  it('ignores comments', () => {
    expect(codeOnly('// NEXT_PUBLIC_FEATURE_A is off')).toBe('');
    expect(codeOnly(' * NEXT_PUBLIC_FEATURE_A is off')).toBe('');
    expect(codeOnly("const a = x === 'true'; // NEXT_PUBLIC_FEATURE_A")).not.toContain('FEATURE_A');
    expect(codeOnly("const url = 'https://a.b/c';")).toContain('https://');
  });
});

describe('the feature flag registry', () => {
  it('lists every flag the code reads', () => {
    const missing = [...reads.keys()].filter((flag) => !registry[flag]).sort();
    const lines = missing.map((flag) => {
      const list = reads.get(flag) ?? [];
      const def = list.find((read) => read.default)?.default ?? 'off';
      const apps = [...new Set(list.map((read) => appOf(read.file)))].sort();
      return `  "${flag}": ${JSON.stringify({ default: def, apps, home: list[0].file })}`;
    });
    expect(lines, 'add these lines to packages/config/feature-flags.json').toEqual([]);
  });

  it('lists no flag that no code reads any more', () => {
    const stale = Object.keys(registry).filter((flag) => !reads.has(flag));
    expect(stale, 'remove these from packages/config/feature-flags.json').toEqual([]);
  });

  it('gives each flag the default every file reads it with', () => {
    const wrong: string[] = [];
    for (const [flag, entry] of Object.entries(registry)) {
      for (const read of reads.get(flag) ?? []) {
        if (read.default && read.default !== entry.default) {
          wrong.push(`${flag} is "${entry.default}" here but ${read.file}:${read.line} reads it as "${read.default}"`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('has at least one read that shows each default', () => {
    const unproven = Object.keys(registry).filter(
      (flag) => !(reads.get(flag) ?? []).some((read) => read.default)
    );
    expect(unproven, "read these with === 'true' or !== 'false' on the same line").toEqual([]);
  });

  it('names the apps that read each flag and a home file that reads it', () => {
    const wrong: string[] = [];
    for (const [flag, entry] of Object.entries(registry)) {
      const list = reads.get(flag) ?? [];
      const apps = [...new Set(list.map((read) => appOf(read.file)))].sort();
      if (JSON.stringify(apps) !== JSON.stringify([...entry.apps].sort())) {
        wrong.push(`${flag}: apps should be ${JSON.stringify(apps)}`);
      }
      if (!list.some((read) => read.file === entry.home)) {
        wrong.push(`${flag}: ${entry.home} does not read it`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('marks exactly the flags the build forces off as cut', () => {
    const marked = Object.keys(registry).filter((flag) => registry[flag].cut).sort();
    expect(marked).toEqual(Object.keys(cutFlags).sort());
    for (const value of Object.values(cutFlags)) expect(value).toBe('false');
  });

  it('holds only known fields', () => {
    for (const [flag, entry] of Object.entries(registry)) {
      expect(flag).toMatch(/^NEXT_PUBLIC_FEATURE_[A-Z0-9_]+$/);
      expect(['on', 'off']).toContain(entry.default);
      expect(Object.keys(entry).every((key) => ['default', 'apps', 'home', 'cut'].includes(key))).toBe(true);
    }
  });
});

describe('turbo.json build env', () => {
  it('covers every flag and Paystack plan code with a pattern, not a list', () => {
    expect(turboEnv).toContain('NEXT_PUBLIC_FEATURE_*');
    expect(turboEnv).toContain('PAYSTACK_PLAN_*');
    const listed = turboEnv.filter(
      (name) => /^NEXT_PUBLIC_FEATURE_./.test(name) && !name.endsWith('*')
    );
    const plans = turboEnv.filter((name) => /^PAYSTACK_PLAN_./.test(name) && !name.endsWith('*'));
    expect([...listed, ...plans]).toEqual([]);
  });

  it('lists only names the code still reads', () => {
    const text = sourceFiles().map((path) => readFileSync(path, 'utf8')).join('\n');
    const stale = turboEnv.filter(
      (name) => !name.includes('*') && !new RegExp(`\\b${name}\\b`).test(text)
    );
    expect(stale, 'remove these from turbo.json').toEqual([]);
  });
});
