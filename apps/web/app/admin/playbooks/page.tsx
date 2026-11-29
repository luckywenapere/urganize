import type { Metadata } from 'next';
import PlaybooksAdminPageClient from './PlaybooksAdminPageClient';

export const metadata: Metadata = {
  title: 'Playbooks',
};

export default function PlaybooksAdminPage() {
  return <PlaybooksAdminPageClient />;
}
