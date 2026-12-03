'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { addDays, dueLabel } from '@/lib/crm/views';
import { crmRequest, type Followup, type Teammate } from './api';
import { firstName, Spinner, Who } from './bits';

// Follow-up rows with Done and Move (#1485). Move offers tomorrow, next week
// or a day you pick, and can hand it to a teammate (who gets a push).

export function FollowupRow({
  followup,
  personName,
  team,
  me,
  today,
  showWho = true,
  onChanged,
}: {
  followup: Followup;
  personName?: string | null;
  team: Teammate[];
  me: string;
  today: string;
  showWho?: boolean;
  onChanged: () => void;
}) {
  const [moving, setMoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const late = followup.dueOn < today;

  const patch = async (body: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    const response = await crmRequest(`/api/admin/crm/followups/${followup.id}`, { method: 'PATCH', body });
    setBusy(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    setMoving(false);
    onChanged();
  };

  return (
    <div className="px-4 py-3">
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={Boolean(followup.doneAt)}
          aria-label={`Done: ${followup.title}`}
          disabled={busy}
          onClick={() => patch({ done: !followup.doneAt })}
          className={cn('mt-0.5 h-4 w-4 shrink-0 rounded border', followup.doneAt ? 'border-brand bg-brand' : 'border-stroke-strong hover:border-brand')}
        />
        <div className="min-w-0 flex-1">
          <div className={cn('text-sm text-content-primary', followup.doneAt && 'text-content-tertiary line-through')}>{followup.title}</div>
          <div className={cn('font-mono text-xs', late ? 'text-status-error' : 'text-content-tertiary')}>
            {personName ? (
              <Link href={`/admin/crm/p/${followup.personId}`} className="font-sans hover:underline">
                {personName}
              </Link>
            ) : null}
            {personName ? ' · ' : ''}
            {dueLabel(followup, today)}
            {showWho && followup.assigneeUserId !== me ? <span className="font-sans"> · {firstName(team, followup.assigneeUserId)}</span> : null}
          </div>
        </div>
        {busy ? <Spinner className="text-content-tertiary" /> : null}
        <button type="button" onClick={() => setMoving((open) => !open)} className="text-xs font-medium text-content-tertiary hover:text-content-primary">
          Move
        </button>
        {showWho ? <Who userId={followup.assigneeUserId} team={team} /> : null}
      </div>
      {moving ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 pl-7">
          <Button size="sm" variant="outline" onClick={() => patch({ dueOn: addDays(today, 1) })}>
            Tomorrow
          </Button>
          <Button size="sm" variant="outline" onClick={() => patch({ dueOn: addDays(today, 7) })}>
            Next week
          </Button>
          <input
            type="date"
            aria-label="Pick a day"
            min={today}
            defaultValue={followup.dueOn}
            onChange={(event) => event.target.value && patch({ dueOn: event.target.value })}
            className="h-8 rounded-md border border-stroke-control bg-transparent px-2 font-mono text-xs"
          />
          <select
            aria-label="Hand to"
            value={followup.assigneeUserId}
            onChange={(event) => patch({ assigneeUserId: event.target.value })}
            className="h-8 rounded-md border border-stroke-control bg-transparent px-2 text-xs"
          >
            {team.map((mate) => (
              <option key={mate.userId} value={mate.userId}>
                {mate.userId === me ? 'Me' : mate.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      {error ? <p className="mt-1 pl-7 text-xs text-status-error">{error}</p> : null}
    </div>
  );
}
