import type { Metadata } from 'next';
import SettingsPageClient from './SettingsPageClient';

export const metadata: Metadata = {
  title: 'CRM, bring in and take out',
};

export default function CrmSettingsPage() {
  return <SettingsPageClient />;
}
