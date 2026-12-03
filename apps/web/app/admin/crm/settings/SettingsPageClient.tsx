'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth-store';
import { Button } from '@/components/ui/button';
import { Download, Info, Upload } from '@/components/icons';
import { crmDownload, crmRequest } from '@/components/admin/crm/api';
import { Glass, GlassHeader, Spinner } from '@/components/admin/crm/bits';
import { AppUsersCard } from '@/components/admin/crm/AppUsersCard';

// /admin/crm/settings — bring in a list, take it out, remove someone, and the
// stages (#1485, mock screen 13), and bring in app users (mock crm-users-and-types).

type Preview = { matched: Array<{ column: string; becomes: string }>; rows: number; fresh: number; existing: number; skippedNoName: number; truncated: boolean };

export default function SettingsPageClient() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.isLoading);
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState<{ people: number } | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/auth');
      return;
    }
    void crmRequest<{ people: unknown[] }>('/api/admin/crm').then((response) => {
      if (!response.ok && response.forbidden) router.replace('/dashboard');
      if (response.ok) setCounts({ people: response.data.people.length });
    });
  }, [authLoading, user, router]);

  const pick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    setPreview(null);
    setDone(null);
    setError(null);
    if (!chosen) return;
    if (chosen.size > 3_000_000) {
      setError('That file is too big. Split it into files under 3 MB.');
      return;
    }
    const text = await chosen.text();
    setFile({ name: chosen.name, text });
    setBusy(true);
    const response = await crmRequest<{ preview: Preview }>('/api/admin/crm/import', { method: 'POST', body: { csv: text, commit: false } });
    setBusy(false);
    if (!response.ok) setError(response.error);
    else setPreview(response.data.preview);
  };

  const bringIn = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    const response = await crmRequest<{ added: number; addedTo: number }>('/api/admin/crm/import', { method: 'POST', body: { csv: file.text, commit: true } });
    setBusy(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    setDone(`Brought in ${response.data.added} new people. Added a note to ${response.data.addedTo} already in the CRM.`);
    setPreview(null);
    setFile(null);
  };

  const download = async () => {
    setBusy(true);
    const problem = await crmDownload('/api/admin/crm/export', 'urganize-crm.csv');
    setBusy(false);
    if (problem) setError(problem);
  };

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.02em]">Bring in, take out</h1>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-4">
        <AppUsersCard />
        <Glass className="overflow-hidden">
          <GlassHeader title="Bring in a list" hint="A spreadsheet, Google Contacts or your LinkedIn connections, as a CSV file" />
          <div className="flex flex-col gap-3 p-4">
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-stroke-strong px-4 py-3 text-sm hover:bg-bg-hover">
              <Upload className="h-4 w-4 text-content-tertiary" aria-hidden="true" />
              <span className="flex-1 truncate">{file ? file.name : 'Choose a CSV file'}</span>
              {preview ? <span className="font-mono text-xs text-content-tertiary">{preview.rows} rows</span> : null}
              <input type="file" accept=".csv,text/csv" onChange={pick} className="sr-only" />
            </label>
            {busy && !preview ? <Spinner className="text-content-tertiary" /> : null}
            {preview ? (
              <>
                <div className="text-xs font-semibold text-content-tertiary">Columns it matched</div>
                <div className="divide-y divide-stroke-subtle rounded-lg border border-stroke-control">
                  {preview.matched.map((match) => (
                    <div key={match.column} className="flex justify-between gap-3 px-3 py-2 text-sm">
                      <span className="font-mono text-xs text-content-secondary">{match.column}</span>
                      <span>{match.becomes}</span>
                    </div>
                  ))}
                </div>
                <div className="flex items-start gap-2 rounded-lg bg-bg-hover/60 p-3 text-sm text-content-secondary">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {preview.fresh} new {preview.fresh === 1 ? 'person' : 'people'} as New, kind Lead. {preview.existing} already in the CRM will be added to, not copied.
                    {preview.skippedNoName ? ` ${preview.skippedNoName} have no name and are skipped.` : ''}
                    {preview.truncated ? ' Only the first 3,000 rows are read.' : ''}
                  </span>
                </div>
                <div className="flex justify-end">
                  <Button onClick={bringIn} disabled={busy || (!preview.fresh && !preview.existing)}>
                    {busy ? <Spinner /> : `Bring in ${preview.fresh} people`}
                  </Button>
                </div>
              </>
            ) : null}
            {done ? <p className="text-sm text-brand">{done}</p> : null}
            {error ? <p className="text-sm text-status-error">{error}</p> : null}
          </div>
        </Glass>
        </div>
        <div className="flex flex-col gap-4">
          <Glass className="overflow-hidden">
            <GlassHeader title="Take it out" hint="Everything, any time. It is our data." />
            <div className="flex items-center justify-between gap-3 p-4">
              <div className="text-sm text-content-secondary">{counts ? `${counts.people} people and every note, as a CSV file` : 'Every person and note, as a CSV file'}</div>
              <Button variant="outline" size="sm" onClick={download} disabled={busy}>
                <Download /> Download
              </Button>
            </div>
          </Glass>
          <Glass className="overflow-hidden">
            <GlassHeader title="Remove a person" hint="When someone asks us to forget them" />
            <div className="p-4 text-sm text-content-secondary">
              Deletes the person and every note about them, for good. It is on each person’s page under the ••• menu, and it asks you to type their name first.
            </div>
          </Glass>
          <Glass className="overflow-hidden">
            <GlassHeader title="Stages and kinds" />
            <div className="flex flex-col gap-1.5 p-4 text-sm text-content-secondary">
              <div><b className="text-content-primary">Leads:</b> New, Talking, Demo booked, Trial, Paying, Lost</div>
              <div><b className="text-content-primary">Investors:</b> New, Talking, Due diligence, Committed, Passed</div>
              <div><b className="text-content-primary">Partners, Press:</b> New, Talking, Working together, Ended</div>
            </div>
          </Glass>
        </div>
      </div>
    </div>
  );
}
