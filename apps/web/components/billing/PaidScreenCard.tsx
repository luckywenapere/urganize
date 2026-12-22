'use client';

import { ArrowRight, Check } from '@/components/icons';
import { Button } from '@/components/ui/button';

// Plan wall v2, screen 8 (#1683): what was paid, the next date, one button in.
export function PaidScreenCard({
  screen,
  onOpen,
}: {
  screen: { title: string; line: string; button: string };
  onOpen: () => void;
}) {
  return (
    <div className="flex w-full max-w-sm flex-col gap-6">
      <div role="status" className="surface-glass flex flex-col items-center gap-4 rounded-xl px-5 py-8 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-primary/15 text-primary" aria-hidden="true">
          <Check className="size-7" />
        </span>
        <h1 className="font-display text-[28px] leading-[1.1] text-balance text-content-primary">{screen.title}</h1>
        <p className="text-[15px] leading-relaxed text-content-secondary">{screen.line}</p>
      </div>
      <Button size="lg" className="min-h-11 w-full" onClick={onOpen}>
        {screen.button}
        <ArrowRight className="size-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
