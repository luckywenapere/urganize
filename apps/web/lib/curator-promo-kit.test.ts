import { describe, expect, it } from 'vitest';
import {
  PROMO_KIT_FILES,
  promoKitCaption,
  promoKitDownloadName,
  promoKitPrefix,
  promoKitShortLink,
} from './curator-promo-kit';

const UID = '00000000-0000-4000-a000-0000000000c1';

describe('curator promo kit', () => {
  it('keeps each kit under the curator and the slug it was made for', () => {
    expect(promoKitPrefix(UID, 'soundwave-spotlight')).toBe(
      `curator/${UID}/promo/soundwave-spotlight/`
    );
  });

  it('never builds a path from a slug that is not a real slug', () => {
    expect(promoKitPrefix(UID, '../photo')).toBeNull();
    expect(promoKitPrefix(UID, '')).toBeNull();
    expect(promoKitPrefix('not-a-uuid/..', 'soundwave-spotlight')).toBeNull();
  });

  it('has the video, the story and the post, in that order', () => {
    expect(PROMO_KIT_FILES.map((file) => file.kind)).toEqual(['video', 'story', 'post']);
    expect(PROMO_KIT_FILES.map((file) => file.file)).toEqual(['video.mp4', 'story.png', 'post.png']);
  });

  it('uses the short link on urganize.app', () => {
    expect(promoKitShortLink('soundwave-spotlight')).toBe('urganize.app/pitch/soundwave-spotlight');
  });

  it('writes a caption that names the curator and carries the link', () => {
    const caption = promoKitCaption('Soundwave Spotlight', 'soundwave-spotlight');
    expect(caption).toContain('No need to email us or DM us again.');
    expect(caption).toContain('Send your song and your EPK to Soundwave Spotlight through our link on Urganize.');
    expect(caption).toContain('urganize.app/pitch/soundwave-spotlight');
  });

  it('promises nothing a free pitch does not give', () => {
    // A free pitch has no reply deadline, and every kit is made once, so the
    // caption must stay true whatever the curator charges later.
    const caption = promoKitCaption('BLVK RADIODAILY', 'blvk-radiodaily');
    expect(caption).not.toMatch(/7 days|credits|refund|money back|every song|anything/i);
    expect(caption).not.toContain('—');
  });

  it('names the downloaded files after the curator', () => {
    expect(promoKitDownloadName('Soundwave Spotlight', 'video')).toBe(
      'Soundwave Spotlight promo video.mp4'
    );
    expect(promoKitDownloadName('BLVK / RADIO', 'story')).toBe('BLVK RADIO promo story.png');
  });
});
