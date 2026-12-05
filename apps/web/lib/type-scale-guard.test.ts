import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TYPE_SCALE_PX, countTypeScaleIssues, findTypeScaleIssues } from './type-scale';

/**
 * One type scale and one font (2026-12-05, #1555; mock docs/mocks/type-scale).
 *
 * Screens drifted to 7 to 9 text sizes each, some at 9px and 10px, with DM Mono
 * beside DM Sans. The scale is now 11, 13, 15, 20 and 36px (28 and 40 on a
 * phone, 64 for the website hero), and `font-mono` is DM Sans with tabular
 * figures. This guard keeps new code on the scale.
 *
 * It is a ratchet: about two thousand older class strings are off the scale,
 * and screens move over one at a time. type-scale-baseline.json records how
 * many each file has today. A file may go down, never up, and a file not in the
 * baseline may have none. When you move a screen onto the scale, refresh the
 * baseline so the lower count is held:
 *
 *   UPDATE_TYPE_SCALE_BASELINE=1 pnpm --filter @urganize/web exec vitest run lib/type-scale-guard.test.ts
 *
 * Reads class strings in source (no DOM in vitest here); inline `fontSize` in
 * style objects and CSS files are not checked yet.
 */

const WEB = join(__dirname, '..');
const BASELINE_PATH = join(__dirname, 'type-scale-baseline.json');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    if (entry === 'node_modules' || entry === '.next') return [];
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const rel = (path: string) => relative(WEB, path).split(sep).join('/');

const FILES = [join(WEB, 'components'), join(WEB, 'app')]
  .flatMap(walk)
  .filter((path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path))
  // Route handlers draw images (share cards), sized for a 1200px canvas.
  .filter((path) => !path.includes(`${sep}app${sep}api${sep}`))
  .filter((path) => !/[\\/]app[\\/].*[\\/](opengraph-image|twitter-image|icon|apple-icon)\.tsx$/.test(path))
  .filter((path) => !/[\\/]app[\\/].*[\\/]route\.tsx?$/.test(path));

type Counts = { size: number; mono: number };
const CURRENT: Record<string, Counts> = {};
for (const path of FILES) {
  const counts = countTypeScaleIssues(readFileSync(path, 'utf8'));
  if (counts.size || counts.mono) CURRENT[rel(path)] = counts;
}

if (process.env.UPDATE_TYPE_SCALE_BASELINE) {
  const sorted = Object.fromEntries(Object.entries(CURRENT).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(BASELINE_PATH, `${JSON.stringify(sorted, null, 2)}\n`);
}

const BASELINE: Record<string, Counts> = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));

describe('the type scale', () => {
  it('is five app sizes plus the phone steps and the hero, 11px the smallest', () => {
    expect(TYPE_SCALE_PX).toEqual([11, 13, 15, 20, 28, 36, 40, 64]);
    expect(Math.min(...TYPE_SCALE_PX)).toBe(11);
  });

  it('flags off-scale sizes and font-mono, and passes the scale', () => {
    const tokens = (s: string) => findTypeScaleIssues(s).map((f) => f.token);
    expect(tokens('text-[13px] text-[15px] text-[0.6875rem] text-sm text-xs text-label text-body sm:text-title')).toEqual([]);
    expect(tokens('text-[12.5px] md:text-[10px] text-base text-lg text-2xl text-[0.72rem]')).toEqual([
      'text-base',
      'text-lg',
      'text-2xl',
      'text-[12.5px]',
      'md:text-[10px]',
      'text-[0.72rem]',
    ]);
    expect(tokens('font-mono tabular-nums')).toEqual(['font-mono']);
    // Not text sizes: colours, other utilities, words that contain the name.
    expect(tokens('text-[var(--x)] text-[color:var(--y)] text-content-primary context-lg font-monospace')).toEqual([]);
  });

  it('finds the files it is meant to be checking', () => {
    // A scan that matched nothing would pass the ratchet below.
    expect(FILES.length).toBeGreaterThan(500);
    expect(Object.keys(BASELINE).length).toBeGreaterThan(100);
  });

  it('no file adds an off-scale size or a font-mono', () => {
    const grown = Object.entries(CURRENT)
      .filter(([file, counts]) => {
        const was = BASELINE[file] ?? { size: 0, mono: 0 };
        return counts.size > was.size || counts.mono > was.mono;
      })
      .map(([file, counts]) => {
        const was = BASELINE[file] ?? { size: 0, mono: 0 };
        const path = join(WEB, file);
        const tokens = [...new Set(findTypeScaleIssues(readFileSync(path, 'utf8')).map((f) => f.token))];
        return `${file}: sizes ${was.size} -> ${counts.size}, font-mono ${was.mono} -> ${counts.mono} (${tokens.slice(0, 6).join(', ')}). Use ${TYPE_SCALE_PX.join('/')}px and tabular-nums.`;
      });
    expect(grown).toEqual([]);
  });
});
