import type { Metadata } from 'next';
import CreativeApplicationsAdminPageClient from './CreativeApplicationsAdminPageClient';

export const metadata: Metadata = {
  title: 'Creatives',
};

export default function CreativeApplicationsAdminPage() {
  return <CreativeApplicationsAdminPageClient />;
}
