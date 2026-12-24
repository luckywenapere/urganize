'use client';

// The curators a team can pitch (#1736, founder approved mock
// docs/mocks/curator-pick-list), one list for phone and computer. Each curator
// shows once. One playlist: the row itself is the tick box. More: the row
// opens to a tick box per playlist, and keeps "2 of 10 picked" when closed.
// The rules and words live in lib/curator-pick-list.

import { useMemo, useState } from 'react';
import { ChevronRight } from '@/components/icons';
import type { BrowsablePlaylist } from '@/types/pitching';
import { normalizeCreditPrice } from '@/lib/pitch-credits';
import { creditsAmount } from '@/lib/pitch-summary';
import { curatorLine, groupPlaylistsByCurator, isCuratorOpen } from '@/lib/curator-pick-list';
import { CuratorFace } from './CuratorFace';

const ROW = 'motion-focus flex w-full items-center gap-3 px-4 text-left transition-colors hover:bg-content-primary/[0.03] active:bg-content-primary/[0.06] lg:px-5';

/** The house Check mark is a textile glyph that reads as a diamond at this size. */
function TickBox({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid h-5 w-5 shrink-0 place-items-center rounded-md text-content-inverse transition-colors ${
        on ? 'bg-brand' : 'border-[1.5px] border-stroke-control'
      }`}
    >
      {on ? (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      ) : null}
    </span>
  );
}

export function CuratorPickList({
  playlists,
  selected,
  onToggle,
  label,
}: {
  playlists: BrowsablePlaylist[];
  selected: string[];
  onToggle: (playlistId: string) => void;
  label: string;
}) {
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const groups = useMemo(() => groupPlaylistsByCurator(playlists), [playlists]);

  return (
    <ul className="divide-y divide-stroke-subtle" aria-label={label}>
      {groups.map((group) => {
        const picked = group.playlists.filter((playlist) => selected.includes(playlist.id)).length;
        const only = group.playlists.length === 1 ? group.playlists[0] : null;
        const open = !only && isCuratorOpen(opened[group.key], groups.length);
        const who = (
          <>
            <CuratorFace name={group.curatorName} photoUrl={group.curatorPhotoUrl} size={40} />
            <span className="min-w-0 flex-1 break-words">
              <span className="block text-[15px] font-medium leading-snug text-content-primary">{group.curatorName}</span>
              <span className={`block text-[13px] leading-snug text-content-secondary ${!only && picked > 0 ? 'font-semibold' : ''}`}>
                {curatorLine(group, picked)}
              </span>
            </span>
          </>
        );

        if (only) {
          return (
            <li key={group.key}>
              <button type="button" role="checkbox" aria-checked={picked > 0} onClick={() => onToggle(only.id)} className={`${ROW} min-h-16 py-3`}>
                {who}
                <TickBox on={picked > 0} />
              </button>
            </li>
          );
        }

        return (
          <li key={group.key}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpened((current) => ({ ...current, [group.key]: !open }))}
              className={`${ROW} min-h-16 py-3`}
            >
              {who}
              <span className="grid h-5 w-5 shrink-0 place-items-center text-content-secondary" aria-hidden="true">
                <ChevronRight className={`h-4 w-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} />
              </span>
            </button>
            {open ? (
              <ul className="pb-2" aria-label={`${group.curatorName}'s playlists`}>
                {group.playlists.map((playlist) => {
                  const on = selected.includes(playlist.id);
                  return (
                    <li key={playlist.id}>
                      <button type="button" role="checkbox" aria-checked={on} onClick={() => onToggle(playlist.id)} className={`${ROW} min-h-11 py-2`}>
                        <span className="w-10 shrink-0" aria-hidden="true" />
                        <span className="min-w-0 flex-1 break-words text-[15px] leading-snug text-content-primary">{playlist.name}</span>
                        {group.samePrice === null ? (
                          <span className="shrink-0 text-[13px] tabular-nums text-content-secondary">
                            {creditsAmount(normalizeCreditPrice(playlist.creditPrice))}
                          </span>
                        ) : null}
                        <TickBox on={on} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
