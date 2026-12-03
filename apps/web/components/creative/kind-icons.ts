// One icon for each kind of creative work (#1507), shared by the creative's
// screens and the team's, so a kind reads the same on both sides.

import { Clapperboard, Megaphone, Newspaper, Palette, Users, Video, type LucideIcon } from '@/components/icons';
import type { CreativeKind } from '@/lib/creative-portal';

export const KIND_ICONS: Record<CreativeKind, LucideIcon> = {
  cover_art: Palette,
  content: Clapperboard,
  pr: Newspaper,
  video: Video,
  ads: Megaphone,
  influencer: Users,
};
