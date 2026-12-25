import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { LINK_PREVIEW_SIZE, linkPreviewVersion, type LinkPreviewSong } from './link-preview';
import { renderLinkPreview, type LinkPreviewArt } from './link-preview-card';
import { loadRecapFonts } from './recap-fonts';

// Draws the picture for a shared song link (#1845). Server only.

const READ_TIMEOUT_MS = 5000;
const { width: W, height: H } = LINK_PREVIEW_SIZE;

const jpegUrl = (bytes: Buffer) => `data:image/jpeg;base64,${bytes.toString('base64')}`;

/** The cover, plus itself blurred and dimmed so white text reads on any colour. */
export async function linkPreviewArt(bytes: Uint8Array): Promise<LinkPreviewArt> {
  const cover = await sharp(bytes)
    .rotate()
    .resize(502, 502, { fit: 'cover' })
    .flatten({ background: '#1c1c1e' })
    .jpeg({ quality: 90 })
    .toBuffer();
  // Blurred small, then stretched: the same look for a fraction of the work.
  const small = await sharp(cover).resize(150, 79, { fit: 'cover' }).blur(14).modulate({ saturation: 1.3 }).linear(0.42, 0).png().toBuffer();
  const backdrop = await sharp(small).resize(W, H, { kernel: 'cubic' }).jpeg({ quality: 85 }).toBuffer();
  return { cover: jpegUrl(cover), backdrop: jpegUrl(backdrop) };
}

/** Null when there is no cover or it cannot be read: the card without one is drawn instead. */
async function loadArt(url: string | null): Promise<LinkPreviewArt | null> {
  if (!url) return null;
  try {
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(READ_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`cover ${response.status}`);
    return await linkPreviewArt(new Uint8Array(await response.arrayBuffer()));
  } catch (error) {
    console.error('[link-preview] could not read the cover', error);
    return null;
  }
}

let logo: Promise<string> | null = null;
function loadLogo(): Promise<string> {
  logo ??= readFile(path.join(process.cwd(), 'public', 'images', 'urganize-logo.png'))
    .then((bytes) => `data:image/png;base64,${bytes.toString('base64')}`)
    .catch((error) => {
      logo = null;
      throw error;
    });
  return logo;
}

/** A JPEG, because WhatsApp skips a picture that is too heavy and a PNG of a blurred cover is. */
export async function drawLinkPreview(song: LinkPreviewSong, art: LinkPreviewArt | null): Promise<Buffer> {
  const [fonts, logoUrl] = await Promise.all([loadRecapFonts(), loadLogo()]);
  const png = await new ImageResponse(renderLinkPreview({ song, art, logo: logoUrl }), { width: W, height: H, fonts }).arrayBuffer();
  return sharp(Buffer.from(png)).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
}

/**
 * `requested` is the ?v= the page wrote for this picture. A read that failed
 * looks the same as a song with no cover, so an answer that does not match what
 * the page saw is never kept.
 */
export async function linkPreviewResponse(song: LinkPreviewSong, requested: string | null): Promise<Response> {
  const art = await loadArt(song.coverUrl);
  const jpeg = await drawLinkPreview(song, art);
  const settled = (Boolean(art) || !song.coverUrl) && requested === linkPreviewVersion(song);
  return new Response(new Uint8Array(jpeg), {
    headers: {
      'content-type': 'image/jpeg',
      'cache-control': settled ? 'public, max-age=300, s-maxage=3600' : 'no-store',
    },
  });
}
