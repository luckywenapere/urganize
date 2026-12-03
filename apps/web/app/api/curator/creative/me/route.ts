import { NextRequest, NextResponse } from 'next/server';
import { flagOffResponse, isPitchingFeatureEnabled } from '@/app/api/curator/_shared';
import { requireCuratorUser } from '@/app/api/curator/_shared';
import { CREATIVE_KIND_LABELS } from '@/lib/creative-portal';
import { loadActivePayout, loadCreativeProfile, loadOwedKobo } from '@/lib/creative-portal-server';
import { isCreativeJobsEnabled } from '../_shared';

// GET /api/curator/creative/me — is this portal member a creative, and can they
// be paid? The portal frame asks this to decide which tabs to show, so a
// member who is not a creative gets { creative: null }, never an error.

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!isPitchingFeatureEnabled()) return flagOffResponse();
  const auth = await requireCuratorUser(request);
  if ('error' in auth) return auth.error;

  const loaded = await loadCreativeProfile(auth.adminClient, auth.user.id);
  if ('error' in loaded) return NextResponse.json({ error: 'Could not load your profile.' }, { status: 500 });
  const profile = loaded.profile;
  if (!profile) {
    return NextResponse.json({ creative: null }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const [payout, owedKobo] = await Promise.all([
    loadActivePayout(auth.adminClient, auth.user.id),
    loadOwedKobo(auth.adminClient, auth.user.id),
  ]);

  return NextResponse.json(
    {
      creative: {
        kinds: profile.kinds,
        kindLabels: profile.kinds.map((kind) => CREATIVE_KIND_LABELS[kind]),
        workUrl: profile.workUrl,
        minPriceKobo: profile.minPriceKobo,
        paused: profile.paused,
        canBePaid: Boolean(payout),
        owedKobo,
        jobsEnabled: isCreativeJobsEnabled(),
      },
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
