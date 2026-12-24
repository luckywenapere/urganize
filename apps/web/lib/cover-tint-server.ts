import { unstable_cache } from 'next/cache';
import sharp from 'sharp';
import { tintFromHex, tintFromPixels } from './cover-tint';

const READ_TIMEOUT_MS = 2500;

/** The average colour of a picture's bytes, dimmed for white text. */
export async function tintFromImage(bytes: Uint8Array): Promise<string | null> {
  const pixels = await sharp(bytes).resize(16, 16, { fit: 'fill' }).toColourspace('srgb').ensureAlpha().raw().toBuffer();
  return tintFromPixels(pixels);
}

/**
 * The colour behind a fan page, worked out before the page is sent. It has to
 * be there on the first paint: iPhone Safari colours the strip behind the
 * status bar from it, and a colour a script adds later left that strip black
 * (#1757). Read once per picture and kept; null (the dark ground) when the
 * picture cannot be read, which is not kept, so the next visit tries again.
 */
export async function loadCoverTint(cover: { url: string | null; color: string }): Promise<string | null> {
  const { url } = cover;
  if (!url) return tintFromHex(cover.color);
  try {
    // Signed links change every hour; the picture's own path does not.
    const key = new URL(url).pathname;
    return await unstable_cache(
      async () => {
        const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(READ_TIMEOUT_MS) });
        if (!response.ok) throw new Error(`cover ${response.status}`);
        const tint = await tintFromImage(new Uint8Array(await response.arrayBuffer()));
        if (!tint) throw new Error('cover has no colour');
        return tint;
      },
      ['cover-tint-v1', key]
    )();
  } catch {
    return null;
  }
}
