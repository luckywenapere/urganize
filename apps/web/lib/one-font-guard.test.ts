import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * One font everywhere: DM Sans, the logo's (founder call, 2026-12-25, #1491).
 * Screens, emails, share pictures and the marketing site. System fonts may
 * follow DM Sans as a fallback; a serif, a code font or a retired face may not
 * be named at all. packages/stageshow is left out: it draws fake phones and
 * code windows for demos.
 */
const ROOT = join(__dirname, '..', '..', '..');
const PLACES = ['apps/web', 'apps/homepage/app', 'apps/homepage/lib', 'packages/ui/src', 'supabase/templates'];
const SKIP = new Set(['node_modules', '.next', 'public']);
const OTHER_FONT =
  /['"\s:,=+](Young[ +]Serif|DM[ +]Mono|Space[ +](?:Mono|Grotesk)|Instrument[ +]Sans|Fraunces|Georgia|Times New Roman|Courier(?: New)?|Menlo|Consolas|SFMono-Regular|ui-monospace|monospace|serif)\s*['",;)&:]/;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    if (SKIP.has(entry)) return [];
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/** Lines that set a font, comments left out. */
export function otherFonts(source: string): string[] {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !/^\s*\/\//.test(line))
    .filter((line) => /font|MONO|SERIF/i.test(line) && OTHER_FONT.test(line));
}

describe('one font', () => {
  it('spots a second font and passes DM Sans with system fallbacks', () => {
    expect(otherFonts("h1 { font-family:'Young Serif', Georgia, serif; }")).toHaveLength(1);
    expect(otherFonts("fontFamily: 'ui-monospace, Menlo, monospace'")).toHaveLength(1);
    expect(otherFonts("const MONO = 'DM Mono';")).toHaveLength(1);
    expect(otherFonts('<link href="https://fonts.googleapis.com/css2?family=Young+Serif&amp;x">')).toHaveLength(1);
    expect(otherFonts("font-family: 'DM Sans', system-ui, Arial, sans-serif;")).toEqual([]);
  });

  it('no screen, email or picture names another font', () => {
    const found = PLACES.flatMap((place) => walk(join(ROOT, place)))
      .filter((path) => /\.(tsx?|css|html)$/.test(path) && !/\.test\.tsx?$/.test(path))
      .flatMap((path) => otherFonts(readFileSync(path, 'utf8')).map((line) => `${relative(ROOT, path)}: ${line.trim().slice(0, 120)}`));
    expect(found).toEqual([]);
  });

  it('the font files our emails point at are in the public folder', () => {
    for (const file of ['dm-sans-regular.woff2', 'dm-sans-bold.woff2']) {
      expect(existsSync(join(ROOT, 'apps/web/public/email/fonts', file))).toBe(true);
    }
  });
});
