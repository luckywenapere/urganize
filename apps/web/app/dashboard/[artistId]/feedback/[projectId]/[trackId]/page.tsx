import type { Metadata } from 'next';
import ReportPageClient from './ReportPageClient';

export const metadata: Metadata = {
  title: 'Feedback',
};

export default function FeedbackReportPage() {
  return <ReportPageClient />;
}
