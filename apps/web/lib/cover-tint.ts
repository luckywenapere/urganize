// The one flat colour a fan page puts behind the phone's status bar and
// Safari's bottom bar, taken from the cover. Those strips are painted with the
// page's own background colour, so without this they stay near-black while the
// blurred cover fills the rest.

/** What shows until the cover is read, and when it cannot be. */
export const FAN_PAGE_GROUND = '#0e0e10';

/** White text sits on this colour (the footer), so a bright cover is dimmed to
 *  at most this relative luminance: white on it is then at least 7:1. */
const MAX_LUMINANCE = 0.1;

type Rgb = [number, number, number];

const channel = (value: number) => {
  const s = value / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

export const luminance = ([r, g, b]: Rgb) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

const toHex = (rgb: Rgb) => `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;

/** The same hue, dimmed only as far as white text needs. */
function dim(rgb: Rgb): string {
  let scale = 1;
  while (scale > 0 && luminance(rgb.map((value) => Math.floor(value * scale)) as Rgb) > MAX_LUMINANCE) scale -= 0.02;
  return toHex(rgb.map((value) => Math.floor(value * Math.max(scale, 0))) as Rgb);
}

/** The average colour of RGBA pixels, dimmed. Null when nothing is opaque. */
export function tintFromPixels(pixels: ArrayLike<number>): string | null {
  const sum: Rgb = [0, 0, 0];
  let weight = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const alpha = pixels[i + 3];
    for (let c = 0; c < 3; c += 1) sum[c] += pixels[i + c] * alpha;
    weight += alpha;
  }
  return weight ? dim(sum.map((value) => value / weight) as Rgb) : null;
}

/** A cover with no picture already has its colour. */
export function tintFromHex(hex: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return FAN_PAGE_GROUND;
  const value = parseInt(match[1], 16);
  return dim([value >> 16, (value >> 8) & 255, value & 255]);
}
