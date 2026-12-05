/**
 * The type scale (2026-12-05, #1555, mock docs/mocks/type-scale).
 *
 * Five text sizes for the app, 11px the smallest, and one display size for
 * the marketing hero. The Tailwind names live in
 * packages/config/tailwind/preset.js (`text-label`, `text-small`, `text-body`,
 * `text-section`, `text-title-phone` / `text-title`, `text-display-phone` /
 * `text-display`); this file is the list the guard checks against.
 *
 * One font: DM Sans. `font-mono` is DM Sans with tabular figures since the same
 * day, and new code writes `tabular-nums` instead.
 */

/** Every pixel size a screen may use. 28 and 40 are the phone steps of the
 * page title and the hero; 64 is the hero itself. */
export const TYPE_SCALE_PX = [11, 13, 15, 20, 28, 36, 40, 64] as const;

/** Tailwind size names and the pixels they resolve to in the preset. */
const NAMED_PX: Record<string, number> = {
  label: 11,
  small: 13,
  body: 15,
  section: 20,
  'title-phone': 28,
  title: 36,
  'display-phone': 40,
  display: 64,
  xs: 11,
  sm: 13,
  base: 14,
  lg: 16,
  xl: 18,
  '2xl': 22,
  '3xl': 28,
  '4xl': 36,
  // Not in the preset, so Tailwind's defaults.
  '5xl': 48,
  '6xl': 60,
  '7xl': 72,
  '8xl': 96,
  '9xl': 128,
};

const ON_SCALE = new Set<number>(TYPE_SCALE_PX);

export type TypeScaleFinding = { kind: 'size' | 'mono'; token: string };

// A class token: optional variants (`sm:`, `md:hover:`), optional `!`, then
// the utility. The look-behind keeps `context-lg` or `data-[x]:text-lg` parts
// from matching in the middle of another word.
const SIZE_NAMED = /(?<![\w-])(?:[\w-]+:)*!?text-(label|small|body|section|title-phone|title|display-phone|display|xs|sm|base|lg|xl|[2-9]xl)(?![\w-])/g;
const SIZE_ARBITRARY = /(?<![\w-])(?:[\w-]+:)*!?text-\[(\d*\.?\d+)(px|rem|em)\]/g;
const MONO = /(?<![\w-])(?:[\w-]+:)*!?font-mono(?![\w-])/g;

function pixels(value: number, unit: string): number {
  return unit === 'px' ? value : value * 16;
}

/** Every off-scale text size and every `font-mono` in a piece of source. */
export function findTypeScaleIssues(source: string): TypeScaleFinding[] {
  const found: TypeScaleFinding[] = [];
  for (const match of source.matchAll(SIZE_NAMED)) {
    const px = NAMED_PX[match[1]];
    if (!ON_SCALE.has(px)) found.push({ kind: 'size', token: match[0] });
  }
  for (const match of source.matchAll(SIZE_ARBITRARY)) {
    const px = pixels(Number(match[1]), match[2]);
    if (!ON_SCALE.has(Math.round(px * 100) / 100)) found.push({ kind: 'size', token: match[0] });
  }
  for (const match of source.matchAll(MONO)) found.push({ kind: 'mono', token: match[0] });
  return found;
}

/** Counts per kind, the shape the baseline keeps per file. */
export function countTypeScaleIssues(source: string): { size: number; mono: number } {
  const counts = { size: 0, mono: 0 };
  for (const finding of findTypeScaleIssues(source)) counts[finding.kind] += 1;
  return counts;
}
