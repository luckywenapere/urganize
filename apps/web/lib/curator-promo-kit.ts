// The promo kit: posts made for each curator, with their own link on them, that
// they can post where artists follow them (issue #1503).
//
// Three files per curator, kept in the private release-assets bucket under
// curator/<user_id>/promo/<slug>/. The slug is in the path on purpose: a kit
// carries the link it was made with, so changing the link leaves the old kit
// behind and the card says a new one is being made, instead of handing out
// posts that point at a link that no longer works.
//
// The files are made OUTSIDE the app. The video is a real recording of the
// pitching flow with the curator's own name, photo and playlists in it, which
// a serverless function cannot film, so a curator who publishes their page
// sees "being made" until the next batch runs.

import { isValidCuratorSlug } from './curator-public';

export type PromoKitKind = 'video' | 'story' | 'post';

export const PROMO_KIT_FILES: readonly { kind: PromoKitKind; file: string; label: string }[] = [
  { kind: 'video', file: 'video.mp4', label: 'Video' },
  { kind: 'story', file: 'story.png', label: 'Story' },
  { kind: 'post', file: 'post.png', label: 'Post' },
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The folder a curator's kit lives in, or null when either part is unsafe. */
export function promoKitPrefix(userId: string, slug: string): string | null {
  if (!UUID.test(userId) || !isValidCuratorSlug(slug)) return null;
  return `curator/${userId}/promo/${slug}/`;
}

/** The link printed on every post: short, and on the name people know. */
export function promoKitShortLink(slug: string): string {
  return `urganize.app/pitch/${slug}`;
}

/**
 * The caption to paste under a post. It promises nothing about replies or
 * money, because most curators take free pitches, which carry no deadline, and
 * a kit is made once while prices can change.
 */
export function promoKitCaption(displayName: string, slug: string): string {
  return `No need to email us or DM us again. Send your song and your EPK to ${displayName} through our link on Urganize. ${promoKitShortLink(slug)}`;
}

/** What a downloaded file is called on the curator's phone. */
export function promoKitDownloadName(displayName: string, kind: PromoKitKind): string {
  const name = displayName.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Urganize';
  const file = PROMO_KIT_FILES.find((entry) => entry.kind === kind)?.file ?? 'video.mp4';
  const ext = file.slice(file.lastIndexOf('.'));
  return `${name} promo ${kind}${ext}`;
}
