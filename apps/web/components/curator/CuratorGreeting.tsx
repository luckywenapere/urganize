'use client';

// The greeting at the top of the playlist owner's Pitches page (#1445): the
// team home's "Saturday afternoon" over "Good afternoon, Tolu.", from the same
// helper (chatCardGreeting). The hour comes from the device clock, so the
// server renders the plain heading and the browser swaps in the greeting:
// useSyncExternalStore keeps that swap free of a hydration mismatch.

import { useSyncExternalStore } from 'react';
import { chatCardGreeting } from '@/lib/home-desktop/chat-card';

const noSubscribe = () => () => {};

export function CuratorGreeting({
  name,
  fallback,
  className,
  lineClassName,
}: {
  name: string | null | undefined;
  /** What the server, and a browser before hydration, shows. */
  fallback: string;
  className: string;
  lineClassName: string;
}) {
  // One string, so the snapshot compares by value and stays stable.
  const snapshot = useSyncExternalStore(
    noSubscribe,
    () => {
      const hello = chatCardGreeting({ name });
      return `${hello.line}\n${hello.greeting}`;
    },
    () => null,
  );
  if (!snapshot) return <h1 className={className}>{fallback}</h1>;
  const [line, greeting] = snapshot.split('\n');
  return (
    <div>
      <p className={lineClassName}>{line}</p>
      <h1 className={className}>{greeting}</h1>
    </div>
  );
}
