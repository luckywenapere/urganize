import type { Metadata } from 'next';
import ProjectPageClient from './ProjectPageClient';

// The project's name is not known until it loads, so the title is the generic one.
export const metadata: Metadata = {
  title: 'Get feedback',
};

export default function FeedbackProjectPage() {
  return <ProjectPageClient />;
}
