'use client';

// The curator's Earnings page: bank account, price, strikes, and what has
// actually been sent to their bank.
//
// One page-level load rather than the useCuratorStore mechanics its three
// siblings share: those exist for profile/playlists/pitches, which the curator
// re-visits and edits piecemeal, while this reads one aggregate route
// (GET /api/curator/earnings) built for exactly this screen and mutates through
// four narrow routes (bank account, price). A shared store would buy nothing
// here and would tempt a second, thinner shape of CuratorEarnings into
// existence.

import { useCallback, useEffect, useState } from 'react';
import { CuratorShell } from '@/components/curator/CuratorShell';
import { CuratorLoadError } from '@/components/curator/CuratorLoadError';
import { CuratorEarningsDeskSkeleton, CuratorEarningsSkeleton } from '@/components/loading/CuratorSkeleton';
import { EarningsDesk } from '@/components/curator/desk/EarningsDesk';
import { useIsDesktopViewport } from '@/components/workspace/useIsDesktopViewport';
import { useCuratorStore } from '@/stores/useCuratorStore';
import {
  PITCH_PRICE_MAX_KOBO,
  PITCH_PRICE_MIN_KOBO,
  nairaToKobo,
  splitPitchPrice,
  validatePitchPrice,
} from '@/lib/pitch-payments';
import {
  EARNINGS_EMPTY,
  INBOX_PAUSED,
  STOP_PAID_PITCHES,
  TAKE_PAID_PITCHES,
  earningsRow,
  formatPitchDate,
  priceFieldHelp,
  priceNotLiveYet,
  priceOutOfBand,
  recoveryAppliedLine,
  recoveryOwedLine,
  rowRefundedLine,
  strikesLine,
  windowNote,
} from '@/lib/pitch-payment-copy';
import {
  loadCuratorEarnings,
  saveCuratorPricing,
  stopCuratorPricing,
} from '@/lib/pitch-payments-client';
import type { CuratorEarnings } from '@/types/pitch-payments';
import {
  DESK_CARD,
  DESK_TITLE,
  PHONE_CARD,
  PHONE_TITLE,
  PayoutAccountSection,
  primaryButtonClass,
  secondaryButtonClass,
  inputClass,
  type SectionVariant,
} from '@/components/curator/PayoutAccountSection';

/** Whether artists are actually charged right now, and what to do about it if not. */
function priceNotLiveReason(earnings: CuratorEarnings): Parameters<typeof priceNotLiveYet>[0] | null {
  if (earnings.livePriceKobo !== null) return null;
  if (!earnings.pricing?.isLive) return 'off';
  if (!earnings.payoutAccount) return 'no_account';
  if (earnings.payoutAccount.status !== 'active') return 'account_review';
  if (earnings.paused) return 'paused';
  return 'off';
}

/** The pitch price: set it, see the share preview, switch paid pitches on or off. */
function PricingSection({
  earnings,
  onSaved,
  variant = 'phone',
}: {
  earnings: CuratorEarnings;
  onSaved: () => void;
  variant?: SectionVariant;
}) {
  const isDesk = variant === 'desk';
  const pricing = earnings.pricing;
  const [priceInput, setPriceInput] = useState(() =>
    pricing?.priceKobo ? String(Math.round(pricing.priceKobo / 100)) : ''
  );
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');

  const kobo = priceInput.trim() ? nairaToKobo(priceInput) : null;
  const check = kobo !== null ? validatePitchPrice(kobo) : null;
  const share = kobo !== null && check?.ok ? splitPitchPrice(kobo, earnings.config.feeBps).curatorShareKobo : null;
  const isLive = pricing?.isLive ?? false;
  const reason = priceNotLiveReason(earnings);

  const submit = async () => {
    setError('');
    if (kobo === null) {
      setError('Enter a price in naira.');
      return;
    }
    if (check && !check.ok) {
      setError(check.error);
      return;
    }
    setIsBusy(true);
    try {
      const result = await saveCuratorPricing(String(Math.round(kobo / 100)), true);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSaved();
    } finally {
      setIsBusy(false);
    }
  };

  const stop = async () => {
    setError('');
    setIsBusy(true);
    try {
      const result = await stopCuratorPricing();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSaved();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section className={isDesk ? DESK_CARD : PHONE_CARD}>
      <p className={isDesk ? DESK_TITLE : PHONE_TITLE}>Your price</p>

      <div className="flex items-center gap-2">
        <span className="text-sm text-content-tertiary">₦</span>
        <input
          type="text"
          inputMode="numeric"
          value={priceInput}
          onChange={(event) => setPriceInput(event.target.value)}
          placeholder="5,000"
          className={inputClass}
        />
      </div>

      {share !== null ? (
        <p className="text-xs text-content-tertiary">{priceFieldHelp(share)}</p>
      ) : (
        <p className="text-xs text-content-tertiary">{priceOutOfBand(PITCH_PRICE_MIN_KOBO, PITCH_PRICE_MAX_KOBO)}</p>
      )}

      <p className="text-xs text-content-tertiary">{windowNote(pricing?.responseWindowHours)}</p>

      {reason ? (
        <p className="text-sm text-status-warning">{priceNotLiveYet(reason)}</p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void submit()} disabled={isBusy} className={primaryButtonClass}>
          {isBusy ? 'Saving…' : isLive ? (isDesk ? 'Save' : 'Update price') : TAKE_PAID_PITCHES}
        </button>
        {isLive ? (
          <button type="button" onClick={() => void stop()} disabled={isBusy} className={secondaryButtonClass}>
            {isDesk ? 'Stop charging' : STOP_PAID_PITCHES}
          </button>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-status-error">
          {error}
        </p>
      ) : null}
    </section>
  );
}

/** What has actually been sent to the bank, newest first. A refunded row is
 *  greyed out and says so: nothing from it reached the curator. */
function EarningsList({ earnings }: { earnings: CuratorEarnings }) {
  const emptyLine = earnings.payoutAccount
    ? 'No pitches paid for yet. They will show up here.'
    : EARNINGS_EMPTY;

  return (
    <section className="space-y-2">
      <p className="text-[11px] uppercase tracking-[0.16em] text-content-tertiary">Earnings</p>
      {earnings.earnings.length === 0 ? (
        <p className="rounded-xl border border-stroke-control bg-bg-surface/60 shadow-[0_6px_18px_rgb(0_0_0/0.06)] backdrop-blur-sm p-4 text-sm text-content-secondary">
          {emptyLine}
        </p>
      ) : (
        <ul className="space-y-2">
          {earnings.earnings.map((row) => {
            const refunded = row.status !== 'paid';
            return (
              <li
                key={row.id}
                className="rounded-xl border border-stroke-control bg-bg-surface/60 shadow-[0_6px_18px_rgb(0_0_0/0.06)] backdrop-blur-sm p-3"
              >
                <p className={`text-sm ${refunded ? 'text-content-tertiary' : 'text-content-primary'}`}>
                  {earningsRow(row.songTitle, row.artistName, row.sentToBankKobo, formatPitchDate(row.paidAt))}
                </p>
                {refunded ? (
                  <p className="mt-1 text-xs text-status-warning">{rowRefundedLine}</p>
                ) : row.recoveryAppliedKobo > 0 ? (
                  <p className="mt-1 text-xs text-content-tertiary">
                    {recoveryAppliedLine(row.recoveryAppliedKobo)}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function CuratorEarningsPageClient() {
  const [earnings, setEarnings] = useState<CuratorEarnings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    setIsLoading(true);
    const result = await loadCuratorEarnings();
    if (!result.ok) {
      setLoadError(result.error);
      setIsLoading(false);
      return;
    }
    setLoadError('');
    setEarnings(result.data);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const isDesktop = useIsDesktopViewport();
  const pitches = useCuratorStore((state) => state.pitches);
  const pitchesHydrated = useCuratorStore((state) => state.hydrated);
  const isLoadingPitches = useCuratorStore((state) => state.isLoadingPitches);
  const loadPitches = useCuratorStore((state) => state.loadPitches);

  // "Waiting on replies" reads the inbox, so a computer loads it here too.
  useEffect(() => {
    if (isDesktop) void loadPitches();
  }, [isDesktop, loadPitches]);

  if (isDesktop) {
    return (
      <CuratorShell>
        {loadError ? (
          <div className="mb-4">
            <CuratorLoadError
              message={loadError}
              variant={earnings ? 'banner' : 'blocking'}
              isRetrying={isLoading}
              onRetry={() => void load()}
            />
          </div>
        ) : null}
        {isLoading && !earnings ? (
          <>
            <div className="mb-5 space-y-2">
              <h1 className="font-display text-[30px] leading-[38px] text-content-primary">Earnings</h1>
              <p className="text-sm text-content-secondary">Artists pay you each time you listen and reply.</p>
            </div>
            <CuratorEarningsDeskSkeleton />
          </>
        ) : earnings ? (
          <EarningsDesk
            earnings={earnings}
            pitches={pitches}
            pitchesLoaded={pitchesHydrated && !isLoadingPitches}
            notices={
              earnings.paused || earnings.strikeCount > 0 || earnings.recoveryOwedKobo > 0 ? (
                <div className="mt-4 space-y-2">
                  {earnings.paused ? (
                    <p role="status" className="rounded-xl border border-status-error/30 bg-status-error/10 p-3 text-sm text-status-error">
                      {INBOX_PAUSED}
                    </p>
                  ) : null}
                  {earnings.strikeCount > 0 ? (
                    <p className="text-sm text-content-secondary">{strikesLine(earnings.strikeCount)}</p>
                  ) : null}
                  {earnings.recoveryOwedKobo > 0 ? (
                    <p className="text-sm text-status-warning">{recoveryOwedLine(earnings.recoveryOwedKobo)}</p>
                  ) : null}
                </div>
              ) : null
            }
            priceCard={<PricingSection earnings={earnings} onSaved={() => void load()} variant="desk" />}
            bankCard={<PayoutAccountSection account={earnings.payoutAccount} onSaved={() => void load()} variant="desk" />}
          />
        ) : null}
      </CuratorShell>
    );
  }

  return (
    <CuratorShell>
      <div className="space-y-6">
        <header className="space-y-2">
          <p className="text-[11px] uppercase tracking-[0.16em] text-content-tertiary">Earnings</p>
          <h1 className="font-display text-2xl text-content-primary">Get paid to review songs</h1>
          <p className="text-sm text-content-secondary">
            Artists pay you each time you listen and reply to a pitch.
          </p>
        </header>

        {loadError ? (
          <CuratorLoadError
            message={loadError}
            variant={earnings ? 'banner' : 'blocking'}
            isRetrying={isLoading}
            onRetry={() => void load()}
          />
        ) : null}

        {isLoading && !earnings ? (
          <CuratorEarningsSkeleton />
        ) : earnings ? (
          <>
            <PayoutAccountSection account={earnings.payoutAccount} onSaved={() => void load()} />
            <PricingSection earnings={earnings} onSaved={() => void load()} />

            {earnings.paused ? (
              <p role="status" className="rounded-xl border border-status-error/30 bg-status-error/10 p-3 text-sm text-status-error">
                {INBOX_PAUSED}
              </p>
            ) : null}

            {earnings.strikeCount > 0 ? (
              <p className="text-sm text-content-secondary">{strikesLine(earnings.strikeCount)}</p>
            ) : null}

            {earnings.recoveryOwedKobo > 0 ? (
              <p className="text-sm text-status-warning">{recoveryOwedLine(earnings.recoveryOwedKobo)}</p>
            ) : null}

            <EarningsList earnings={earnings} />
          </>
        ) : null}
      </div>
    </CuratorShell>
  );
}
