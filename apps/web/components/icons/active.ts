import type { SVGProps } from 'react';

/**
 * How a SELECTED nav icon is drawn (#1514): filled, so the chosen tab is told
 * apart by shape and not by colour alone (WCAG 1.4.1).
 *
 * Both icon sets take plain SVG props on the root svg, after their own
 * defaults, so spreading these overrides `fill="none"` on every icon.
 *  - fill: a soft currentColor wash inside each closed shape. Children with no
 *    fill of their own inherit it; the two house marks that already fill a
 *    shape keep their solid fill.
 *  - strokeWidth: a heavier structural stroke for the house marks, whose
 *    interior gestures carry their own width. Lucide ignores it on purpose:
 *    the `.lucide` rule in globals.css sets its stroke width in CSS, which
 *    beats this attribute, so on lucide marks the fill alone does the work.
 *
 * Unselected icons get nothing, so they render exactly as before.
 */
const ACTIVE: Pick<SVGProps<SVGSVGElement>, 'fill' | 'fillOpacity' | 'strokeWidth'> = {
  fill: 'currentColor',
  fillOpacity: 0.22,
  strokeWidth: 2,
};

const NONE: Pick<SVGProps<SVGSVGElement>, 'fill' | 'fillOpacity' | 'strokeWidth'> = {};

/** Spread onto a nav icon: `<Icon {...navIconProps(isActive)} />`. */
export function navIconProps(active: boolean) {
  return active ? ACTIVE : NONE;
}
