import { describe, expect, it } from 'vitest';
import { buyPreview, releasePreview, releasePreviewLine } from './link-preview-pages';

const cover = { url: null, color: '#1c1c1e' };
const track = { title: 'Honest', durationSeconds: 192, buyToken: null, totalKobo: null };
const page = { title: 'Honest', artistName: 'Dorian', phase: 'out' as const, releaseDate: null, cover, songs: [track], smartLinkUrl: null };

describe('release page preview', () => {
  it('offers pre-save, with the day, before release', () => {
    const early = { ...page, phase: 'presave' as const, releaseDate: '2027-01-15', smartLinkUrl: 'https://a.link/x' };
    expect(releasePreview(early).action).toBe('Pre-save');
    expect(releasePreviewLine(early)).toBe('Out Friday, 15 January. Pre-save it now.');
  });
  it('never offers a pre-save the page does not have', () => {
    const early = { ...page, phase: 'presave' as const, releaseDate: '2027-01-15' };
    expect(releasePreview(early).action).toBeNull();
    expect(releasePreviewLine(early)).toBe('Out Friday, 15 January.');
  });
  it('mentions buying only when a song is on sale', () => {
    expect(releasePreviewLine(page)).toBe('Play it on your music app.');
    expect(releasePreviewLine({ ...page, songs: [{ ...track, buyToken: 't' }] })).toContain('buy it');
  });
});

it('draws no Play button for a song that is off sale', () => {
  expect(buyPreview({ state: 'off', title: 'Honest', artistName: 'Dorian', cover }).action).toBeNull();
});
