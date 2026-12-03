import type { Metadata } from 'next';
import CrmPageClient from './CrmPageClient';

export const metadata: Metadata = {
  title: 'CRM',
};

export default function CrmPage() {
  return <CrmPageClient />;
}
