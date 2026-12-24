'use client';

import { useEffect, useLayoutEffect, useRef, type ComponentType } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Flag,
  ListChecks,
  Lock,
  UserPlus,
} from '@/components/icons';
import { HOME_CARD } from '@/components/home-desktop/home-style';
import { PathDropCover } from '@/components/home/PathDropCover';
import type { PathStep, RolloutPath } from '@/lib/home/rollout-path';
import { rolloutPathView, type PathNodeIcon, type PathViewItem } from '@/lib/home/rollout-path-view';

/**
 * Your path (#1614, mock docs/mocks/home-with-path, Oyin approved 18 Dec 2026).
 * Fills the three-tab Home's "Your activities" slot while a drop is before its
 * release day. The road runs up the card toward release day: the first item
 * is drawn at the bottom. One big step has Continue over it; done steps are
 * ticked; later steps are locked. Steps higher up are smaller and fainter
 * (worked out on scroll, plain CSS transforms); with reduced motion they stay
 * flat. Words come from lib/home/rollout-path-view.ts.
 */

/** The road window's height. The skeleton uses the same, so Home does not jump. */
export const PATH_WINDOW_HEIGHT = 404;
/** Left and right sway of the steps, like the mock. */
const SWAY = [0, 34, 0, -34];

type IconComponent = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>;
const ICONS: Record<PathNodeIcon, IconComponent> = {
  date: CalendarDays,
  plan: ListChecks,
  invite: UserPlus,
  first: CheckCircle2,
  activity: ClipboardList,
  finish: Flag,
};

export function RolloutPathCard({
  path,
  onContinue,
  coverUrl = null,
  onChooseDrop,
}: {
  path: Extract<RolloutPath, { mode: 'path' }>;
  /** Continue on the big step. Step 3 of the plan opens a sheet from here. */
  onContinue: (step: PathStep) => void;
  /** The drop's cover, shown in the picker. */
  coverUrl?: string | null;
  /** Opens the list of drops (#1723). Left out with only one drop, and then no picker is drawn. */
  onChooseDrop?: () => void;
}) {
  const view = rolloutPathView(path);
  const windowRef = useRef<HTMLDivElement>(null);
  const nowKey = view.items.find((item) => item.type === 'node' && item.state === 'now')?.key ?? null;

  // Open with the big step near the bottom of the window, so the road above
  // it shows what comes next.
  useLayoutEffect(() => {
    const win = windowRef.current;
    if (!win) return;
    const target = win.querySelector<HTMLElement>('[data-path-now]') ?? win.querySelector<HTMLElement>('[data-path-done]');
    if (!target) {
      win.scrollTop = win.scrollHeight;
      return;
    }
    const bottom = target.getBoundingClientRect().bottom - win.getBoundingClientRect().top + win.scrollTop;
    win.scrollTop = Math.max(0, bottom - (win.clientHeight - 96));
  }, [nowKey, path.releaseId]);

  // Depth: higher in the window is further away. Off with reduced motion.
  useEffect(() => {
    const win = windowRef.current;
    if (!win || typeof window === 'undefined') return;
    const flat = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const items = Array.from(win.querySelectorAll<HTMLElement>('[data-path-item]'));
    if (flat) {
      for (const el of items) el.style.transform = `translateX(${Number(el.dataset.x) || 0}px)`;
      return;
    }
    let frame = 0;
    const paint = () => {
      frame = 0;
      const height = win.clientHeight - 40;
      for (const el of items) {
        const y = el.offsetTop - win.scrollTop + el.offsetHeight / 2;
        const d = Math.max(0, Math.min(1, y / height));
        const scale = 0.7 + 0.3 * d;
        const x = (Number(el.dataset.x) || 0) * (0.25 + 0.75 * d);
        const lift = (1 - d) * (1 - d) * 40;
        el.style.transform = `translate(${x}px, ${lift}px) scale(${scale})`;
        el.style.opacity = (0.55 + 0.45 * Math.min(1, d * 1.3)).toFixed(3);
      }
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(paint);
    };
    paint();
    win.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      win.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [view.items]);

  let sway = 0;
  return (
    <section className={`${HOME_CARD} !px-0 !py-0`} aria-label="Your path" data-home-block="rollout-path">
      <header className="min-h-[54px] px-5 pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[20px] font-normal leading-6 text-content-primary">Your path</h2>
          <p className="shrink-0 text-[13px] tabular-nums leading-[18px] text-content-secondary">{view.meta}</p>
        </div>
        {onChooseDrop ? (
          <button
            type="button"
            onClick={onChooseDrop}
            aria-haspopup="dialog"
            aria-label={`${path.title}, ${view.dayLine}. Choose another drop`}
            className="motion-focus motion-press mt-3 flex h-[52px] w-full items-center gap-3 rounded-xl border border-stroke-control bg-bg-surface/70 pl-2 pr-3 text-left"
          >
            <PathDropCover src={coverUrl} size={36} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold leading-5 text-content-primary">{path.title}</span>
              <span className="block truncate text-[13px] leading-[18px] text-content-secondary">{view.dayLine}</span>
            </span>
            <ChevronDown className="h-5 w-5 shrink-0 text-content-primary" aria-hidden="true" />
          </button>
        ) : (
          <p className="truncate text-[13px] leading-[18px] text-content-secondary">
            {path.title} · {view.dayLine}
          </p>
        )}
      </header>
      <div
        ref={windowRef}
        className="relative overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ height: PATH_WINDOW_HEIGHT }}
      >
        {/* Road order is bottom to top, so the list is drawn reversed. */}
        <ol className="flex min-h-full flex-col-reverse justify-start px-4 pb-4 pt-6" aria-label="Steps, first to last">
          {view.items.map((item) => {
            const x = item.type === 'node' ? SWAY[sway++ % SWAY.length] : 0;
            return (
              <li key={item.key} data-path-item data-x={x} className="origin-center will-change-transform" style={{ transform: `translateX(${x}px)` }}>
                <PathItem item={item} continueLabel={view.continueLabel} onContinue={onContinue} />
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function PathItem({
  item,
  continueLabel,
  onContinue,
}: {
  item: PathViewItem;
  continueLabel: string;
  onContinue: (step: PathStep) => void;
}) {
  if (item.type === 'divider') {
    return (
      <div className="my-2 flex items-center gap-3">
        <span className="h-px flex-1 bg-[color:var(--home-line)]" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-content-secondary">{item.label}</span>
        {item.right ? <span className="text-[11px] tabular-nums text-content-secondary">{item.right}</span> : null}
        <span className="h-px flex-1 bg-[color:var(--home-line)]" />
      </div>
    );
  }
  if (item.type === 'folded') {
    return (
      <div className="mb-1 flex h-10 items-center gap-2.5 rounded-full border border-[color:var(--home-line)] px-3 text-[13px]">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="font-semibold text-content-primary">{item.label}</span>
        <span className="ml-auto text-[11px] tabular-nums text-content-secondary">{item.right}</span>
      </div>
    );
  }

  const Icon = ICONS[item.icon];
  const now = item.state === 'now';
  const muted = item.state === 'later' || item.state === 'skipped' || item.state === 'finish';
  const stateWord = item.state === 'done' ? 'done' : now ? 'now' : item.state === 'skipped' ? 'not now' : item.state === 'finish' ? '' : 'later';
  return (
    <div
      className="flex flex-col items-center py-1.5"
      data-path-now={now ? '' : undefined}
      data-path-done={item.state === 'done' ? '' : undefined}
    >
      {now && item.step ? (
        <button
          type="button"
          onClick={() => item.step && onContinue(item.step)}
          className="surface-glass surface-glass-strong motion-focus motion-press mb-2.5 inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold text-content-primary"
          aria-label={`${continueLabel}: ${item.title}`}
        >
          {continueLabel}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
      {item.state === 'done' ? (
        <span className="grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground">
          <Check className="h-5 w-5" aria-hidden="true" />
        </span>
      ) : now ? (
        <span
          className={`grid h-[84px] w-[84px] place-items-center rounded-full ring-[6px] ${
            item.late ? 'ring-status-error/25' : 'ring-content-primary/15'
          }`}
        >
          <span
            className={`grid h-[68px] w-[68px] place-items-center rounded-full ${
              item.late ? 'bg-status-error text-white' : 'bg-primary text-primary-foreground'
            }`}
          >
            <Icon className="h-7 w-7" aria-hidden="true" />
          </span>
        </span>
      ) : (
        <span className="surface-glass grid h-12 w-12 place-items-center rounded-full text-content-secondary">
          {item.state === 'finish' ? <Flag className="h-[18px] w-[18px]" aria-hidden="true" /> : <Lock className="h-[18px] w-[18px]" aria-hidden="true" />}
        </span>
      )}
      <div className="mt-1.5 max-w-[200px] text-center">
        <p className={`text-[13px] font-semibold leading-snug ${muted ? 'text-content-secondary' : 'text-content-primary'}`}>
          {item.title}
          {stateWord ? <span className="sr-only">, {stateWord}</span> : null}
        </p>
        {item.sub ? (
          <p
            className={`mt-0.5 text-[11px] tabular-nums ${
              now ? (item.late ? 'font-semibold text-status-error' : 'font-medium text-content-primary') : item.late ? 'text-status-error' : 'text-content-secondary'
            }`}
          >
            {item.sub}
          </p>
        ) : null}
      </div>
    </div>
  );
}

const BAR = 'animate-pulse rounded-full bg-bg-hover';

/** The path card's shape while Home loads: the heading, the picker when there are more drops, then the road window. */
export function RolloutPathCardSkeleton({ picker = false }: { picker?: boolean }) {
  return (
    <div className={`${HOME_CARD} !px-0 !py-0`} aria-busy="true" data-home-block="rollout-path-skeleton">
      <div className="min-h-[54px] px-5 pt-4">
        <span className="flex h-6 items-center justify-between">
          <span className={`block h-4 w-24 ${BAR}`} />
          <span className={`block h-3 w-20 ${BAR}`} />
        </span>
        {picker ? (
          <span className="mt-3 flex h-[52px] items-center gap-3 rounded-xl border border-[color:var(--home-line)] pl-2 pr-3">
            <span className="h-9 w-9 shrink-0 animate-pulse rounded-lg bg-bg-hover" />
            <span>
              <span className="flex h-5 items-center">
                <span className={`block h-3.5 w-28 ${BAR}`} />
              </span>
              <span className="flex h-[18px] items-center">
                <span className={`block h-3 w-20 ${BAR}`} />
              </span>
            </span>
          </span>
        ) : (
          <span className="flex h-[18px] items-center">
            <span className={`block h-3 w-36 ${BAR}`} />
          </span>
        )}
      </div>
      <div className="flex flex-col-reverse items-center gap-6 overflow-hidden px-4 pb-4 pt-6" style={{ height: PATH_WINDOW_HEIGHT }}>
        <span className="flex flex-col items-center gap-2">
          <span className="h-[68px] w-[68px] animate-pulse rounded-full bg-bg-hover" />
          <span className={`block h-3 w-28 ${BAR}`} />
        </span>
        {[34, 0, -34].map((x) => (
          <span key={x} className="flex flex-col items-center gap-2" style={{ transform: `translateX(${x}px)` }}>
            <span className="h-12 w-12 animate-pulse rounded-full bg-bg-hover" />
            <span className={`block h-3 w-20 ${BAR}`} />
          </span>
        ))}
      </div>
    </div>
  );
}
