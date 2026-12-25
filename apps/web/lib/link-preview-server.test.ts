import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { drawLinkPreview, linkPreviewArt, linkPreviewResponse } from './link-preview-server';
import { linkPreviewVersion, type LinkPreviewSong } from './link-preview';
import nextConfig from '../next.config.js';

// Draws the real picture through the route's own path: satori throws on a
// layout it cannot draw, and only when it draws it. Set LINK_PREVIEW_OUT to a
// folder to keep the pictures and look at them.
const OUT = process.env.LINK_PREVIEW_OUT;

const cover = (background: string) =>
  sharp({ create: { width: 900, height: 900, channels: 3, background } }).png().toBuffer();

/** Speckled all over: the heaviest kind of picture to store. */
const busyCover = () =>
  sharp({ create: { width: 900, height: 900, channels: 3, background: '#000', noise: { type: 'gaussian', mean: 128, sigma: 40 } } })
    .png()
    .toBuffer();

const song = (over: Partial<LinkPreviewSong>): LinkPreviewSong => ({
  title: 'Honest',
  artistName: 'Dorian',
  action: 'Play',
  coverUrl: null,
  ...over,
});

const cases: [string, Partial<LinkPreviewSong>, string | null][] = [
  ['cover', {}, '#b8451f'],
  ['white-cover', { action: 'Pre-save' }, '#ffffff'],
  ['long-title', { title: 'The Night We Lost Our Way Home From Lagos (feat. Everybody We Know)', artistName: 'Dorian and the Mainland Orchestra' }, '#2f8f94'],
  ['yoruba', { title: 'Ọlọ́run Ṣẹ́gun', artistName: 'Adéṣọlá' }, '#6a4fc0'],
  ['no-cover', { title: 'Owambe Love' }, null],
  ['no-cover-long', { title: 'The Night We Lost Our Way Home From Lagos', action: null }, null],
];

describe('drawLinkPreview', () => {
  for (const [name, over, colour] of cases) {
    it(`draws ${name} at 1200 x 630, light enough for WhatsApp`, async () => {
      const jpeg = await drawLinkPreview(song(over), colour ? await linkPreviewArt(await cover(colour)) : null);
      if (OUT) {
        mkdirSync(OUT, { recursive: true });
        writeFileSync(`${OUT}/${name}.jpg`, jpeg);
      }
      expect(await sharp(jpeg).metadata()).toMatchObject({ format: 'jpeg', width: 1200, height: 630 });
      expect(jpeg.length).toBeLessThan(300_000);
    }, 30_000);
  }

  it('stays light with a very busy cover', async () => {
    expect((await drawLinkPreview(song({}), await linkPreviewArt(await busyCover()))).length).toBeLessThan(300_000);
  }, 30_000);

  it('keeps white text readable over a pure white cover', async () => {
    const { backdrop } = await linkPreviewArt(await cover('#ffffff'));
    const { channels } = await sharp(Buffer.from(backdrop.split(',')[1], 'base64')).stats();
    // White words on 118 grey pass 4.5:1.
    for (const channel of channels) expect(channel.max).toBeLessThanOrEqual(118);
  });
});

it('is kept only when it is the picture the page asked for', async () => {
  const cache = async (v: string | null) => (await linkPreviewResponse(song({}), v)).headers.get('cache-control');
  expect(await cache(linkPreviewVersion(song({})))).toContain('s-maxage');
  expect(await cache(linkPreviewVersion(song({ coverUrl: 'https://x.co/a.jpg' })))).toBe('no-store');
  expect(await cache(null)).toBe('no-store');
}, 30_000);

it('sends the fonts and logo with both picture routes', () => {
  const traced = (nextConfig as { outputFileTracingIncludes: Record<string, string[]> }).outputFileTracingIncludes;
  for (const route of ['/m/[artist]/[release]/card', '/buy/[token]/card']) {
    expect(traced[route]).toEqual(['./assets/fonts/*.ttf', './public/images/urganize-logo.png']);
  }
});
