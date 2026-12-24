'use client';

import { ThumbImage } from '@/components/shared/ThumbImage';

/** A drop's cover beside its name, or the Urganize mark when it has none (as on the catalog cards). */
export function PathDropCover({ src, size }: { src: string | null; size: 36 | 44 }) {
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden border border-stroke-default bg-bg-elevated ${size === 44 ? 'h-11 w-11 rounded-[10px]' : 'h-9 w-9 rounded-lg'}`}
      aria-hidden="true"
    >
      {src ? (
        <ThumbImage src={src} alt="" width={size} height={size} className="h-full w-full object-cover" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- small static mark
        <img src="/images/urganize-mark.png" alt="" className="app-wordmark h-4 w-auto opacity-40" />
      )}
    </span>
  );
}
