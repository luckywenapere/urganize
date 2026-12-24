'use client';

import { Check, X } from '@/components/icons';
import { Sheet } from '@/components/records/RecordParts';
import { PathDropCover } from '@/components/home/PathDropCover';
import { dropLine, type DropChoice } from '@/lib/home/rollout-path-drops';

/**
 * The list behind the drop picker on Your path (#1723, mock
 * docs/mocks/path-drop-picker). Nearest release day first, then drops with no
 * day yet. One tap picks a drop and closes.
 */
export function PathDropSheet({
  choices,
  currentId,
  coverOf,
  onPick,
  onClose,
}: {
  choices: DropChoice[];
  currentId: string;
  coverOf: (releaseId: string) => string | null;
  onPick: (releaseId: string) => void;
  onClose: () => void;
}) {
  const dated = choices.filter((choice) => choice.releaseDay);
  const undated = choices.filter((choice) => !choice.releaseDay);
  const rows = (list: DropChoice[], label: string) => (
    <ul aria-label={label}>
      {list.map((choice) => {
        const on = choice.id === currentId;
        const line = dropLine(choice);
        return (
          <li key={choice.id}>
            <button
              type="button"
              aria-current={on ? 'true' : undefined}
              onClick={() => onPick(choice.id)}
              className={`motion-focus motion-press flex min-h-[60px] w-full items-center gap-3 rounded-xl px-2 py-2 text-left ${on ? 'bg-bg-hover' : 'hover:bg-bg-hover'}`}
            >
              <PathDropCover src={coverOf(choice.id)} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold leading-5 text-content-primary">{choice.title}</span>
                <span className="block truncate text-[13px] leading-[18px] text-content-secondary">
                  {line.day ? `${line.day} · ` : ''}
                  {line.late ? <span className="font-semibold text-status-error">{line.late}</span> : null}
                  {line.late && line.rest ? ', ' : ''}
                  {line.rest}
                </span>
              </span>
              {on ? (
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
  const groupLabel = 'px-2 pb-1 pt-3 text-[13px] font-medium text-content-secondary';

  return (
    <Sheet label="Choose a drop" onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 pl-1">
          <h2 className="text-[20px] font-semibold leading-7 text-content-primary">Choose a drop</h2>
          <p className="mt-0.5 text-[13px] leading-5 text-content-secondary">Your path shows one drop at a time.</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="motion-focus -mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-content-secondary hover:bg-bg-hover"
        >
          <X className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
      <div className="-mx-2 mt-1 max-h-[62dvh] overflow-y-auto overscroll-contain">
        {dated.length > 0 && undated.length > 0 ? <p className={groupLabel}>Next release day first</p> : null}
        {dated.length > 0 ? rows(dated, 'Drops with a release day') : null}
        {undated.length > 0 ? (
          <>
            <p className={groupLabel}>No release day yet</p>
            {rows(undated, 'Drops with no release day yet')}
          </>
        ) : null}
      </div>
    </Sheet>
  );
}
