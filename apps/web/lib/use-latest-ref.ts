'use client';

import { useRef, type RefObject } from 'react';
import { useIsomorphicLayoutEffect } from './use-isomorphic-layout-effect';

/**
 * A ref that always holds the latest value, for effects and handlers that must
 * read it without re-running when it changes (a callback prop, the current
 * pathname). Use this instead of writing `ref.current = value` in the render
 * body: React 19 may render a component without committing it, and lint
 * (react-hooks/refs) rejects writing a ref during render.
 *
 * The ref is updated in a layout effect, so it is current before any effect
 * or event handler of the same commit reads it.
 */
export function useLatestRef<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useIsomorphicLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
