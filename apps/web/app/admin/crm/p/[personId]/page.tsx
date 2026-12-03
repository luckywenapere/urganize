import type { Metadata } from 'next';
import PersonPageClient from './PersonPageClient';

export const metadata: Metadata = {
  title: 'CRM',
};

export default async function CrmPersonPage({ params }: { params: Promise<{ personId: string }> }) {
  const { personId } = await params;
  return <PersonPageClient personId={personId} />;
}
