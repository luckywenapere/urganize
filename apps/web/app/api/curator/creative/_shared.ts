import { NextRequest, NextResponse } from 'next/server';
import { requireCuratorUser } from '@/app/api/curator/_shared';
import { isCreativeJobsEnabled as creativeJobsSwitch } from '@/lib/creative-portal';
import { loadCreativeProfile, type CreativeProfile } from '@/lib/creative-portal-server';

// Auth for the creative side of the portal (issue #1507). A creative is a
// portal member (a curator_profiles row) who also has a creative_profiles row.
// Jobs move money, so these routes sit behind the pitch payments flags as well
// as pitching: with payments off there is nothing a creative can be paid for.

export const creativeFlagOff = () => NextResponse.json({ error: 'Not found.' }, { status: 404 });

export const isCreativeJobsEnabled = (): boolean => creativeJobsSwitch();

export async function requireCreativeUser(request: NextRequest) {
  const auth = await requireCuratorUser(request);
  if ('error' in auth) return { error: auth.error };
  const { user, adminClient } = auth;
  const loaded = await loadCreativeProfile(adminClient, user.id);
  if ('error' in loaded) {
    return { error: NextResponse.json({ error: 'Could not load your profile.' }, { status: 500 }) };
  }
  if (!loaded.profile) {
    return { error: NextResponse.json({ error: 'This is only for creatives.' }, { status: 403 }) };
  }
  return { user, adminClient, profile: loaded.profile satisfies CreativeProfile };
}
