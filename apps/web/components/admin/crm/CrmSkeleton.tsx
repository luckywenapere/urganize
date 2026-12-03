'use client';

import { SkeletonBlock } from '@/components/loading/SkeletonBlock';
import { GLASS } from './bits';
import { cn } from '@/lib/utils';

// Loading shapes for the CRM pages (#1485): the same blocks, in the same
// order and sizes, as the live screens, so nothing jumps when data lands.

const Bone = ({ className }: { className?: string }) => <SkeletonBlock className={cn('rounded-md', className)} />;

function Box() {
  return (
    <div className={cn(GLASS, 'p-3')}>
      <Bone className="h-[78px] w-full" />
      <div className="mt-2 flex items-center gap-1">
        <Bone className="h-9 w-9" />
        <Bone className="h-9 w-9" />
        <span className="flex-1" />
        <Bone className="h-8 w-24" />
      </div>
    </div>
  );
}

function Rows({ count }: { count: number }) {
  return (
    <div className={cn(GLASS, 'divide-y divide-stroke-subtle overflow-hidden')}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <Bone className="h-8 w-8 rounded-full" />
          <div className="flex-1">
            <Bone className="h-4 w-1/2" />
            <Bone className="mt-1.5 h-3 w-1/3" />
          </div>
          <Bone className="h-7 w-7 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function Chips() {
  return (
    <div className="flex flex-wrap gap-1.5">
      <Bone className="h-8 w-24 rounded-full" />
      <Bone className="h-8 w-28 rounded-full" />
      <Bone className="h-8 w-20 rounded-full" />
      <Bone className="h-8 w-20 rounded-full" />
    </div>
  );
}

export function CrmHomeSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading the CRM">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Bone className="h-8 w-20" />
          <Bone className="mt-1 h-7 w-56" />
        </div>
        <div className="flex gap-2">
          <Bone className="h-9 w-28" />
          <Bone className="h-9 w-44" />
        </div>
      </div>
      <Box />
      <div className="lg:hidden">
        <Bone className="h-11 w-full rounded-xl" />
        <div className="mt-4 flex flex-col gap-3">
          <Chips />
          <Bone className="h-4 w-16" />
          <Rows count={3} />
        </div>
      </div>
      <div className="hidden flex-col gap-5 lg:flex">
        <div className="grid grid-cols-5 gap-3">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className={cn(GLASS, 'flex items-center gap-3 px-4 py-3')}>
              <Bone className="h-4 w-4" />
              <div>
                <Bone className="h-6 w-8" />
                <Bone className="mt-1 h-3 w-16" />
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_340px] gap-5">
          <div className="flex flex-col gap-4">
            <Bone className="h-11 w-full rounded-xl" />
            <Chips />
            <div className="grid grid-cols-6 gap-3">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex flex-col gap-2 p-1">
                  <Bone className="h-4 w-20" />
                  <Bone className="h-[109px] w-full rounded-lg" />
                  {i % 2 === 0 ? <Bone className="h-[109px] w-full rounded-lg" /> : null}
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <Rows count={3} />
            <Rows count={3} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function CrmPersonSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <Bone className="h-14 w-14 rounded-full" />
            <div className="flex-1">
              <Bone className="h-8 w-56" />
              <Bone className="mt-2 h-4 w-40" />
            </div>
            <div className="flex gap-2">
              <Bone className="h-9 w-40" />
              <Bone className="h-9 w-28 rounded-full" />
              <Bone className="h-9 w-9" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Bone className="h-[112px] w-full rounded-xl" />
            <Bone className="h-[112px] w-full rounded-xl" />
          </div>
          <Bone className="h-5 w-24" />
          <Bone className="h-[88px] w-full rounded-xl" />
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex gap-3 pl-1">
              <Bone className="h-6 w-6 rounded-full" />
              <div className="flex-1">
                <Bone className="h-3 w-28" />
                <Bone className="mt-2 h-4 w-full" />
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-4">
          <Bone className="h-[296px] w-full rounded-xl" />
          <Bone className="h-[120px] w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function CrmListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
      <Bone className="h-8 w-40" />
      <Bone className="h-4 w-80" />
      <Rows count={rows} />
    </div>
  );
}

/** /admin/crm/week: title and arrows, six stats, four cards. */
export function CrmWeekSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading this week">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Bone className="h-8 w-36" />
          <Bone className="mt-1 h-5 w-48" />
        </div>
        <div className="flex gap-1.5">
          <Bone className="h-9 w-9" />
          <Bone className="h-9 w-9" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={cn(GLASS, 'p-3')}>
            <Bone className="h-6 w-8" />
            <Bone className="mt-1.5 h-3.5 w-20" />
            <Bone className="mt-2 h-3 w-24" />
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Bone className="h-[300px] w-full rounded-xl" />
        <Rows count={5} />
        <Bone className="h-[300px] w-full rounded-xl" />
        <Rows count={4} />
      </div>
    </div>
  );
}
