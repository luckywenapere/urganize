import type { Metadata } from 'next';
import CheckPageClient from './CheckPageClient';

export const metadata: Metadata = {
  title: 'CRM, to check',
};

export default function CrmCheckPage() {
  return <CheckPageClient />;
}
