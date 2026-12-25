import { describe, expect, it } from 'vitest';
import { linkPreviewVersion, songLinkMetadata, titleSize, type LinkPreviewSong } from './link-preview';

const song = (over: Partial<LinkPreviewSong> = {}): LinkPreviewSong => ({
  title: 'Honest',
  artistName: 'Dorian',
  action: 'Play',
  coverUrl: 'https://x.supabase.co/storage/v1/object/sign/covers/a.jpg?token=1',
  ...over,
});

describe('songLinkMetadata', () => {
  const meta = songLinkMetadata({ song: song(), description: 'Play it.', path: '/m/dorian/honest' });

  it('names the song and artist in both blocks, so none of our own advert is inherited', () => {
    expect(meta.openGraph).toMatchObject({ title: 'Honest by Dorian', description: 'Play it.' });
    expect(meta.twitter).toMatchObject({ card: 'summary_large_image', title: 'Honest by Dorian', description: 'Play it.' });
  });

  it('points both at the song picture', () => {
    const [image] = meta.openGraph!.images as { url: string; width: number; height: number }[];
    expect(image).toMatchObject({ width: 1200, height: 630 });
    expect(image.url).toMatch(/^\/m\/dorian\/honest\/card\?v=[a-z0-9]+$/);
    expect(meta.twitter!.images).toEqual([image.url]);
  });

  it('leaves out "by" when there is no artist name', () => {
    expect(songLinkMetadata({ song: song({ artistName: '' }), description: '', path: '/m/a/b' }).title).toBe('Honest');
  });
});

describe('linkPreviewVersion', () => {
  it('changes when anything drawn on the picture changes', () => {
    const versions = [song(), song({ title: 'Honesty' }), song({ artistName: 'Dorian O' }), song({ action: 'Pre-save' }), song({ coverUrl: null })];
    expect(new Set(versions.map(linkPreviewVersion)).size).toBe(5);
    expect(linkPreviewVersion(song())).toBe(linkPreviewVersion(song()));
  });
  it('stays put when only the hourly signature on the cover changes', () => {
    const later = song({ coverUrl: 'https://x.supabase.co/storage/v1/object/sign/covers/a.jpg?token=2' });
    expect(linkPreviewVersion(later)).toBe(linkPreviewVersion(song()));
  });
});

describe('titleSize', () => {
  const steps = [116, 84, 64] as const;
  it('steps down as a title gets longer', () => {
    expect(titleSize('Honest', 520, steps)).toBe(116);
    expect(titleSize('Third Mainland', 520, steps)).toBe(84);
    expect(titleSize('The Night We Lost Our Way Home', 520, steps)).toBe(64);
  });
  it('shrinks for one very long word, never below a readable size', () => {
    expect(titleSize('Supercalifragilistic', 520, steps)).toBeLessThan(64);
    expect(titleSize('A'.repeat(200), 520, steps)).toBe(40);
  });
});
