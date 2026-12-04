'use client';

import { useSyncExternalStore } from 'react';
import { readConsent, subscribeConsent, type ConsentChoice } from '@/lib/consent';

/** This browser's cookie answer, live. 'unknown' during the server render and
 * hydration, since storage is not readable there; callers show nothing until
 * it resolves, so nobody who already answered sees the card flash. */
export function useConsent(): ConsentChoice | null | 'unknown' {
  return useSyncExternalStore(
    subscribeConsent,
    () => readConsent(),
    () => 'unknown' as const
  );
}
