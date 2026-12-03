import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CreativeApplyPageClient } from './CreativeApplyPageClient';

// /curator/apply/creative — creatives apply to take paid jobs (issue #1507).
// No sign-in. An admin answers in /admin/creative-applications; approve mints
// the same single-use /curator/join/<code> link curators get. Server-rendered,
// so the form shows before the JS arrives. Dark with the rest of the portal
// when NEXT_PUBLIC_FEATURE_PITCHING is off.

export const metadata: Metadata = {
  title: 'Get paid jobs from artists',
  description:
    'Designers, content creators, PR, video, ads and influencers: pick paid jobs from artists and get paid straight to your bank.',
};

export default function CreativeApplyPage() {
  if (process.env.NEXT_PUBLIC_FEATURE_PITCHING !== 'true') notFound();
  return <CreativeApplyPageClient />;
}
