import type { Metadata } from 'next';
import FeedbackPageClient from './FeedbackPageClient';

export const metadata: Metadata = {
  title: '5 quick questions',
  description: 'Tell Oyin what Urganize does for you and what would make it better.',
  robots: { index: false, follow: false },
};

// The feedback form (2026-12-02, #1481). urganize.app/feedback redirects here.
// Open to anyone, signed in or not. Mock: docs/mocks/feedback-form/mock.html.
export default function FeedbackPage() {
  return <FeedbackPageClient />;
}
