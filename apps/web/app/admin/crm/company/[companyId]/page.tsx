import type { Metadata } from 'next';
import CompanyPageClient from './CompanyPageClient';

export const metadata: Metadata = {
  title: 'CRM',
};

export default async function CrmCompanyPage({ params }: { params: Promise<{ companyId: string }> }) {
  const { companyId } = await params;
  return <CompanyPageClient companyId={companyId} />;
}
