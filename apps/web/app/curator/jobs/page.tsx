import type { Metadata } from 'next';
import { CreativeMyJobsPageClient } from './CreativeMyJobsPageClient';

// /curator/jobs — the jobs a creative picked, where to deliver, and what was
// paid (#1507).
export const metadata: Metadata = {
  title: 'My jobs',
  robots: { index: false, follow: false },
};

export default function CreativeMyJobsPage() {
  return <CreativeMyJobsPageClient />;
}
