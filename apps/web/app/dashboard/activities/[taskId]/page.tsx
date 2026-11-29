import type { Metadata } from 'next';
import ActivityPageClient from './ActivityPageClient';

// The activity's own page (#1446). Its title is not known until the activity
// loads, so the tab says "Activity", the same call the artist route makes.
export const metadata: Metadata = {
  title: 'Activity',
};

export default function ActivityPage() {
  return <ActivityPageClient />;
}
