import { ActivityPageSkeleton } from '@/components/loading/ActivityPageSkeleton';

// Without this the dashboard's own loading state (Home's) would flash while an
// activity page loads.
export default function ActivityPageLoading() {
  return (
    <div className="mx-auto w-full max-w-[1120px] pb-10 pt-2 lg:pt-4">
      <ActivityPageSkeleton />
    </div>
  );
}
