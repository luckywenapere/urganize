'use client';

import { useState } from 'react';
import { Sheet } from '@/components/admin/Sheet';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CLOSED_REASONS, CRM_STAGE_LABEL, type CrmStage } from '@/lib/crm/stages';
import { crmRequest } from './api';
import { Spinner } from './bits';

// Moving someone to Lost or Passed asks why, in one tap (#1485, mock screen 10).

export function StageDialog({
  personId,
  name,
  stage,
  onClose,
  onMoved,
}: {
  personId: string;
  name: string;
  stage: 'lost' | 'passed';
  onClose: () => void;
  onMoved: () => void;
}) {
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const move = async () => {
    setBusy(true);
    const response = await crmRequest(`/api/admin/crm/people/${personId}`, { method: 'PATCH', body: { stage, reason, note: note.trim() || null } });
    setBusy(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    onMoved();
  };

  return (
    <Sheet title={stage === 'passed' ? `Why did ${name} pass?` : `Why did we lose ${name}?`} onClose={onClose}>
      <p className="-mt-2 text-sm text-content-secondary">One tap. It helps you see why {stage === 'passed' ? 'rounds stall' : 'deals fall through'}.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {CLOSED_REASONS[stage].map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={reason === option}
            onClick={() => setReason(option)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-sm transition-colors',
              reason === option ? 'border-brand bg-brand/10 font-medium text-content-primary' : 'border-stroke-control text-content-secondary hover:bg-bg-hover'
            )}
          >
            {option}
          </button>
        ))}
      </div>
      <label htmlFor="crm-stage-note" className="mb-2 mt-5 block text-sm font-medium text-content-primary">
        Anything to add
      </label>
      <input
        id="crm-stage-note"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        maxLength={500}
        className="h-10 w-full rounded-md border border-stroke-control bg-transparent px-3 text-sm outline-none focus:border-brand"
      />
      {error ? <p className="mt-3 text-sm text-status-error">{error}</p> : null}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={move} disabled={busy}>
          {busy ? <Spinner /> : `Move to ${CRM_STAGE_LABEL[stage as CrmStage]}`}
        </Button>
      </div>
    </Sheet>
  );
}
