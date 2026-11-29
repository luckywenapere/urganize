'use client';

import { useParams } from 'next/navigation';
import { ActivityPageSkeleton } from '@/components/loading/ActivityPageSkeleton';
import { ACTIVITY_PAGE_CARD_CLASS, ACTIVITY_PAGE_INNER_CLASS } from '@/lib/activity-page-style';
import { useActivityPageStore } from '@/stores/useActivityPageStore';

/**
 * The activity's own page (#1446, founder 2026-11-29: "make each task open its
 * own page, just like the way Linear is").
 *
 * This route only owns WHERE the activity sits: a cream card on the wallpaper,
 * like the rollout list. WHAT is in it (the fields, saving, completing, the
 * sheets that follow) is the task engine's, which draws into the slot below
 * (TaskUIEngine's ActivityPagePortal), so the page and every list share one
 * implementation. The skeleton stands in until the engine has drawn it.
 */
export default function ActivityPageClient() {
  const params = useParams<{ taskId: string }>();
  const taskId = typeof params?.taskId === 'string' ? decodeURIComponent(params.taskId) : '';
  const setSlot = useActivityPageStore((s) => s.setSlot);
  const filledFor = useActivityPageStore((s) => s.filledFor);
  // TaskUIProvider loads the engine on any /dashboard path by itself, and the
  // engine reads the activity from the URL, so a pasted link needs nothing more.
  const filled = filledFor !== null && filledFor === taskId;

  return (
    <div className="mx-auto w-full max-w-[1120px] pb-10 pt-2 lg:pt-4">
      {filled ? null : <ActivityPageSkeleton />}
      <div className={filled ? ACTIVITY_PAGE_CARD_CLASS : 'hidden'}>
        <div ref={setSlot} className={ACTIVITY_PAGE_INNER_CLASS} />
      </div>
    </div>
  );
}
