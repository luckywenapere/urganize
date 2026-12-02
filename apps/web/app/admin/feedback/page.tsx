import type { Metadata } from 'next';
import FeedbackAdminPageClient from './FeedbackAdminPageClient';

export const metadata: Metadata = { title: 'Feedback' };

export default function FeedbackAdminPage() {
  return <FeedbackAdminPageClient />;
}
