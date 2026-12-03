'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Info } from '@/components/icons';
import { crmRequest, type AppUserPreview } from './api';
import { Glass, GlassHeader, Spinner } from './bits';

// "People using Urganize" (#1485, approved 3 Dec 2026, mock screens 1 and 2).
// Shows who it will add, by stage, before anything is saved. One save, so one
// Undo takes it back. Nothing is sent to anyone.

const ROWS: Array<{ key: keyof AppUserPreview; label: string; goesTo: string }> = [
  { key: 'paying', label: 'Paying', goesTo: 'Go to Paying' },
  { key: 'trial', label: 'On a trial', goesTo: 'Go to Trial' },
  { key: 'stopped', label: 'Stopped paying', goesTo: 'Go to Lost, reason “Stopped paying”' },
  { key: 'neverPaid', label: 'Never paid', goesTo: 'Go to New' },
];

export function AppUsersCard() {
  const [preview, setPreview] = useState<AppUserPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ saveId: string | null; added: number; linked: number } | null>(null);
  const [undone, setUndone] = useState(false);

  const load = async () => {
    const response = await crmRequest<{ preview: AppUserPreview }>('/api/admin/crm/app-users');
    if (response.ok) setPreview(response.data.preview);
    else setError(response.error);
  };

  useEffect(() => {
    void load();
  }, []);

  const add = async () => {
    setBusy(true);
    setError(null);
    const response = await crmRequest<{ preview: AppUserPreview; saveId: string | null }>('/api/admin/crm/app-users', { method: 'POST' });
    setBusy(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    setDone({ saveId: response.data.saveId, added: response.data.preview.add, linked: response.data.preview.link });
    setUndone(false);
  };

  const undo = async () => {
    if (!done?.saveId) return;
    setBusy(true);
    const response = await crmRequest(`/api/admin/crm/saves/${done.saveId}/undo`, { method: 'POST' });
    setBusy(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    setUndone(true);
    setDone(null);
    void load();
  };

  return (
    <Glass className="overflow-hidden">
      <GlassHeader title="People using Urganize" hint="Each team’s owner, as a lead" />
      <div className="flex flex-col gap-3 p-4">
        {done ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-brand/30 bg-brand/10 p-3" role="status">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            <div className="min-w-0 flex-1 text-sm">
              <div className="font-semibold text-content-primary">
                Added {done.added} {done.added === 1 ? 'person' : 'people'}
              </div>
              {done.linked ? <div className="text-content-secondary">{done.linked} more linked to their team.</div> : null}
              <div className="mt-1 text-xs text-content-tertiary">New sign-ups are added by themselves from now on.</div>
            </div>
            {done.saveId ? (
              <Button variant="ghost" size="sm" onClick={undo} disabled={busy}>
                {busy ? <Spinner /> : 'Undo'}
              </Button>
            ) : null}
          </div>
        ) : !preview ? (
          error ? null : <Spinner className="text-content-tertiary" />
        ) : preview.add + preview.link === 0 ? (
          <p className="text-sm text-content-secondary">Everyone using Urganize is already here. New sign-ups are added by themselves.</p>
        ) : (
          <>
            <div className="divide-y divide-stroke-subtle">
              {ROWS.map((row) => (
                <div key={row.key} className="flex items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-content-primary">{row.label}</div>
                    <div className="text-xs text-content-tertiary">{row.goesTo}</div>
                  </div>
                  <span className="font-mono text-sm tabular-nums text-content-primary">{preview[row.key]}</span>
                </div>
              ))}
            </div>
            <div className="flex items-start gap-2 rounded-lg bg-bg-hover/60 p-3 text-sm text-content-secondary">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {preview.link ? `${preview.link} ${preview.link === 1 ? 'is' : 'are'} already in the CRM and get linked to their team, not copied. ` : ''}
                Our own accounts are left out. The type is guessed from what they picked at sign-up.
              </span>
            </div>
            <Button className="h-11 w-full" onClick={add} disabled={busy}>
              {busy ? <Spinner /> : preview.add ? `Add ${preview.add} ${preview.add === 1 ? 'person' : 'people'}` : `Link ${preview.link}`}
            </Button>
            <p className="text-center text-xs text-content-tertiary">Nothing is sent to them.</p>
          </>
        )}
        {undone ? <p className="text-sm text-content-secondary">Undone. Nobody was added.</p> : null}
        {error ? <p className="text-sm text-status-error">{error}</p> : null}
      </div>
    </Glass>
  );
}
