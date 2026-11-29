'use client';

// The playlist owner's top bar (#1445): the team app's top bar (SwipeTopBar)
// with the curator's own pages as its tabs, so a curator is in the same app
// as everyone else. Same heights, same 17/19px labels at 45% when not lit,
// the same 2.5px green underline, the same Urganize Music circle and green
// avatar. SwipeTopBar itself is not reused: it is wired to the team's swipe
// pager and its avatar menu is all team settings.
//
// The avatar opens a small menu with the two things the old curator header
// carried: the way to the team side, and Sign out.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from '@urganize/ui';
import { LayoutGrid, LogOut } from '@/components/icons';
import { Headphones } from '@/components/icons/lucide';
import { musicHref } from '@/lib/music-host';
import { useHost } from '@/lib/use-host';
import { useAuthStore } from '@/lib/auth-store';
import { markMusicIntroSeen, useMusicIntroSeen } from '@/lib/music-intro';
import { AvatarFace } from '@/components/shell/swipe/AvatarMenu';
import { SHEET_ROW } from '@/components/shell/swipe/SwipeSheet';

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export type CuratorTab = { href: string; label: string };

export const isCuratorTabActive = (pathname: string | null, href: string): boolean =>
  href === '/curator' ? pathname === '/curator' || pathname === '/curator/' : Boolean(pathname?.startsWith(href));

type Props = {
  tabs: ReadonlyArray<CuratorTab>;
  /** Songs waiting: a green dot on Pitches while the curator is on another tab. */
  waiting: number;
  /** Shown as the menu's subtitle. */
  displayName: string;
  /** Curator-only accounts turn the team side on; dual accounts just go there. */
  teamAction: { kind: 'activate'; busy: boolean; onActivate: () => void } | { kind: 'link'; href: string };
  activationError: string;
  onSignOut: () => void;
};

export function CuratorTopBar({ tabs, waiting, displayName, teamAction, activationError, onSignOut }: Props) {
  const pathname = usePathname();
  const host = useHost();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const email = useAuthStore((state) => state.user?.email ?? '');
  const musicSeen = useMusicIntroSeen(userId);
  const rowRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const activeIndex = tabs.findIndex((tab) => isCuratorTabActive(pathname, tab.href));

  // The underline sits under the lit tab. Measured, so it is right for any
  // label width and after the font loads.
  useIsoLayoutEffect(() => {
    const row = rowRef.current;
    const indicator = indicatorRef.current;
    if (!row || !indicator) return;
    const paint = () => {
      const tab = tabRefs.current[activeIndex];
      if (!tab) {
        indicator.style.opacity = '0';
        return;
      }
      const base = row.getBoundingClientRect();
      const rect = tab.getBoundingClientRect();
      indicator.style.transform = `translateX(${rect.left - base.left}px)`;
      indicator.style.width = `${rect.width}px`;
      indicator.style.opacity = '1';
    };
    paint();
    window.addEventListener('resize', paint);
    void document.fonts?.ready.then(paint);
    return () => window.removeEventListener('resize', paint);
  }, [activeIndex, tabs.length]);

  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  // A new page closes the menu (adjusted during render, not in an effect).
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setOpen(false);
  }

  // Four tabs (Earnings) leave no room on a phone for the music circle too.
  const compact = tabs.length > 3;

  return (
    <header className="swipe-topbar sticky top-0 z-40 shrink-0 bg-bg-base pt-[env(safe-area-inset-top,0px)] md:border-b md:border-content-primary/[0.06]">
      <div className="relative flex h-[50px] items-center px-5 md:h-[72px] md:px-8">
        <Link href="/curator" className="motion-focus hidden items-center md:flex" aria-label="Urganize, Pitches">
          <Logo size="sm" priority />
        </Link>
        <nav aria-label="Playlist owner" className="flex h-full items-center md:absolute md:inset-y-0 md:left-1/2 md:-translate-x-1/2">
          <div ref={rowRef} className={`relative flex h-full items-center ${compact ? 'gap-5' : 'gap-6'} md:gap-14`}>
            {tabs.map((tab, i) => {
              const active = i === activeIndex;
              return (
                <Link
                  key={tab.href}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  href={tab.href}
                  aria-current={active ? 'page' : undefined}
                  className={`motion-focus relative flex h-full items-center font-semibold ${compact ? 'text-[16px]' : 'text-[17px]'} md:text-[19px]`}
                >
                  <span className={`text-content-primary ${active ? '' : 'opacity-45'}`}>{tab.label}</span>
                  {tab.href === '/curator' && waiting > 0 && !active ? (
                    <>
                      <span aria-hidden="true" className="absolute -right-2 top-[13px] h-1.5 w-1.5 rounded-full bg-brand md:top-[23px]" />
                      <span className="sr-only">, {waiting} waiting</span>
                    </>
                  ) : null}
                </Link>
              );
            })}
            <span
              ref={indicatorRef}
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1 left-0 h-[2.5px] rounded-full bg-brand md:bottom-2.5"
              style={{ width: 0, opacity: 0 }}
            />
          </div>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link
            href={musicHref(host)}
            onClick={() => markMusicIntroSeen(userId)}
            aria-label={musicSeen ? 'Urganize Music' : 'Urganize Music, new'}
            title="Urganize Music"
            className={`motion-focus relative h-9 w-9 items-center justify-center rounded-full border border-content-primary/[0.12] text-content-primary/75 transition-colors hover:bg-content-primary/[0.06] hover:text-content-primary ${
              compact ? 'hidden md:flex' : 'flex'
            }`}
          >
            <Headphones className="h-[18px] w-[18px]" aria-hidden="true" />
            {musicSeen ? null : <span aria-hidden="true" className="absolute right-0 top-0 h-2 w-2 rounded-full bg-brand" />}
          </Link>
          <div ref={wrapRef} className="relative">
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-label="Account"
              className="motion-press grid h-11 w-11 place-items-center rounded-full outline-none [&:focus-visible>span]:shadow-[0_0_0_2px_rgb(var(--color-brand))] lg:h-12 lg:w-12"
            >
              <span className="grid place-items-center rounded-full lg:hidden">
                <AvatarFace size={32} />
              </span>
              <span className="hidden rounded-full lg:inline-grid">
                <AvatarFace size={40} />
              </span>
            </button>
            {open ? (
              <div
                role="dialog"
                aria-label="Account"
                className="animate-menu-down absolute right-0 top-full z-[160] mt-3 w-[min(20rem,calc(100vw-2.5rem))] origin-top-right rounded-[22px] border border-stroke-default bg-bg-surface p-4 shadow-2xl"
              >
                <div className="pb-3">
                  <p className="truncate text-lg font-semibold text-content-primary">{displayName || 'Playlist owner'}</p>
                  <p className="truncate text-sm text-content-primary/55">{email || 'Playlist owner'}</p>
                </div>
                {teamAction.kind === 'activate' ? (
                  <button
                    type="button"
                    onClick={teamAction.onActivate}
                    disabled={teamAction.busy}
                    className={`${SHEET_ROW} disabled:opacity-60 [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0 [&_svg]:text-content-primary/55`}
                  >
                    <LayoutGrid aria-hidden="true" />
                    <span className="flex-1">{teamAction.busy ? 'Setting up…' : 'Run your rollouts'}</span>
                  </button>
                ) : (
                  <Link
                    href={teamAction.href}
                    className={`${SHEET_ROW} [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0 [&_svg]:text-content-primary/55`}
                  >
                    <LayoutGrid aria-hidden="true" />
                    <span className="flex-1">Your rollouts</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={onSignOut}
                  className={`${SHEET_ROW} [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0 [&_svg]:text-content-primary/55`}
                >
                  <LogOut aria-hidden="true" />
                  <span className="flex-1">Sign out</span>
                </button>
                {activationError ? (
                  <p role="alert" className="pt-2 text-xs text-status-error">
                    {activationError}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
