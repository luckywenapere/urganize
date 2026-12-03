import type { Metadata } from 'next';
import { CreativeRequestsPageClient } from './CreativeRequestsPageClient';

// /curator/requests — open paid jobs for a creative (#1507).
export const metadata: Metadata = {
  title: 'Jobs',
  robots: { index: false, follow: false },
};

export default function CreativeRequestsPage() {
  return <CreativeRequestsPageClient />;
}
