import type { Metadata } from 'next';
import WeekPageClient from './WeekPageClient';

export const metadata: Metadata = {
  title: 'CRM, this week',
};

export default function CrmWeekPage() {
  return <WeekPageClient />;
}
