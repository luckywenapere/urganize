import { NextRequest, NextResponse } from 'next/server';
import { RELEASE_ASSETS_BUCKET } from '@/lib/asset-helpers';
import {
  PROMO_KIT_FILES,
  promoKitCaption,
  promoKitDownloadName,
  promoKitPrefix,
  promoKitShortLink,
  type PromoKitKind,
} from '@/lib/curator-promo-kit';
import { isCuratorPageLive } from '@/lib/curator-public';
import {
  CURATOR_PROFILES_TABLE,
  flagOffResponse,
  isPitchingFeatureEnabled,
  requireCuratorUser,
} from '../_shared';

// The curator's own promo kit (issue #1503): signed links to the posts made for
// them, plus the caption and the short link. Read only. The files are made in a
// batch outside the app (see lib/curator-promo-kit.ts), so a kit that is not
// there yet answers 'making' rather than an error.

const LINK_TTL_SECONDS = 60 * 60;

type KitFile = { kind: PromoKitKind; url: string; downloadUrl: string };

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!isPitchingFeatureEnabled()) return flagOffResponse();
  if (process.env.NEXT_PUBLIC_FEATURE_CURATOR_PAGE !== 'true') return flagOffResponse();

  const auth = await requireCuratorUser(request);
  if ('error' in auth) return auth.error;

  const { data: profile, error } = await auth.adminClient
    .from(CURATOR_PROFILES_TABLE)
    .select('display_name,slug,published_at')
    .eq('user_id', auth.user.id)
    .maybeSingle();
  if (error) {
    console.error('[promo-kit] profile read failed', { userId: auth.user.id, error: error.message });
    return NextResponse.json({ error: 'Could not load your promo kit.' }, { status: 500 });
  }

  const slug = typeof profile?.slug === 'string' ? profile.slug : '';
  const name = typeof profile?.display_name === 'string' ? profile.display_name : '';
  const prefix = slug ? promoKitPrefix(auth.user.id, slug) : null;

  // The kit carries the curator's link, so there is nothing to show before the
  // page is live.
  if (!prefix || !isCuratorPageLive(profile?.published_at)) {
    return NextResponse.json({ state: 'unpublished' }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const storage = auth.adminClient.storage.from(RELEASE_ASSETS_BUCKET);
  const { data: listed, error: listError } = await storage.list(prefix.slice(0, -1), { limit: 20 });
  if (listError) {
    console.error('[promo-kit] list failed', { userId: auth.user.id, error: listError.message });
    return NextResponse.json({ error: 'Could not load your promo kit.' }, { status: 500 });
  }
  const present = new Set((listed ?? []).map((entry) => entry.name));

  const files: KitFile[] = [];
  for (const entry of PROMO_KIT_FILES) {
    if (!present.has(entry.file)) continue;
    const path = `${prefix}${entry.file}`;
    const [view, download] = await Promise.all([
      storage.createSignedUrl(path, LINK_TTL_SECONDS),
      storage.createSignedUrl(path, LINK_TTL_SECONDS, {
        download: promoKitDownloadName(name, entry.kind),
      }),
    ]);
    if (view.data?.signedUrl && download.data?.signedUrl) {
      files.push({ kind: entry.kind, url: view.data.signedUrl, downloadUrl: download.data.signedUrl });
    }
  }

  return NextResponse.json(
    {
      // All three or nothing: a half-made kit would read as a broken one.
      state: files.length === PROMO_KIT_FILES.length ? 'ready' : 'making',
      files: files.length === PROMO_KIT_FILES.length ? files : [],
      caption: promoKitCaption(name, slug),
      link: promoKitShortLink(slug),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
