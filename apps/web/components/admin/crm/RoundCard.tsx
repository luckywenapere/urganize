'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Sheet } from '@/components/admin/Sheet';
import { ToggleGroup } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { roundTotals, shortMoney, type RoundSettings } from '@/lib/crm/views';
import { crmRequest, type Person } from './api';
import { Glass, Spinner } from './bits';

// The round, on top of the Investors board (#1485, mock screen 10). Amounts
// are kept in dollars; ₦ uses the rate typed in Admin, More, Runway.

export type Currency = 'USD' | 'NGN';

export function RoundCard({
  round,
  people,
  ngnPerUsd,
  rateUpdatedAt,
  currency,
  onCurrency,
  onSaved,
}: {
  round: RoundSettings;
  people: Person[];
  ngnPerUsd: number | null;
  rateUpdatedAt: string | null;
  currency: Currency;
  onCurrency: (currency: Currency) => void;
  onSaved: () => void;
}) {
  const totals = roundTotals(people, round.targetUsd);
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(round.label);
  const [target, setTarget] = useState(round.targetUsd ? String(round.targetUsd) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const money = (usd: number) => shortMoney(usd, currency, ngnPerUsd);

  const save = async () => {
    setBusy(true);
    const response = await crmRequest('/api/admin/crm/round', { method: 'PUT', body: { label, targetUsd: Number(target.replace(/[^0-9.]/g, '')) || 0 } });
    setBusy(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    setEditing(false);
    onSaved();
  };

  return (
    <Glass className="p-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-[180px]">
          <div className="text-xs text-content-tertiary">{round.label}</div>
          <div className="font-display text-2xl font-bold tracking-tight text-content-primary">
            {money(totals.committedUsd)}{' '}
            <span className="text-sm font-normal text-content-tertiary">committed{round.targetUsd ? ` of ${money(round.targetUsd)}` : ''}</span>
          </div>
        </div>
        <div className="min-w-[200px] flex-1">
          <div className="h-2 overflow-hidden rounded-full bg-bg-hover" role="progressbar" aria-valuenow={totals.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Round committed">
            <div className="h-full rounded-full bg-brand" style={{ width: `${totals.percent}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between font-mono text-xs text-content-tertiary">
            <span>{totals.committedCount} committed</span>
            <span>{money(totals.diligenceUsd)} more in due diligence</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ToggleGroup<Currency>
            label="Currency"
            value={currency}
            onValueChange={onCurrency}
            options={[
              { value: 'USD', label: '$' },
              { value: 'NGN', label: '₦' },
            ]}
            className="w-24"
          />
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            Edit round
          </Button>
        </div>
      </div>
      <div className="mt-3 text-xs text-content-tertiary">
        {ngnPerUsd ? (
          <>
            ₦ uses ₦{ngnPerUsd.toLocaleString('en-NG')} per $1, the rate in Admin, More, Runway
            {rateUpdatedAt ? `, updated ${new Date(rateUpdatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''}.{' '}
          </>
        ) : (
          <>No naira rate yet, so ₦ shows dollars. </>
        )}
        <Link href="/admin/more" className="font-medium text-content-secondary underline-offset-2 hover:underline">
          Change it
        </Link>
      </div>
      {editing ? (
        <Sheet title="Edit round" onClose={() => setEditing(false)}>
          <label htmlFor="crm-round-label" className="mb-2 block text-sm font-medium">
            Name
          </label>
          <input id="crm-round-label" value={label} onChange={(event) => setLabel(event.target.value)} maxLength={60} className="h-10 w-full rounded-md border border-stroke-control bg-transparent px-3 text-sm" />
          <label htmlFor="crm-round-target" className="mb-2 mt-4 block text-sm font-medium">
            Target, in dollars
          </label>
          <input
            id="crm-round-target"
            inputMode="numeric"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            placeholder="250000"
            className="h-10 w-full rounded-md border border-stroke-control bg-transparent px-3 font-mono text-sm"
          />
          {error ? <p className="mt-3 text-sm text-status-error">{error}</p> : null}
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={busy}>
              {busy ? <Spinner /> : 'Save'}
            </Button>
          </div>
        </Sheet>
      ) : null}
    </Glass>
  );
}
