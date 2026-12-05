'use client';

// The bank account card, shared by a curator's Earnings page and a creative's
// My jobs page (#1507): add an account, confirm the name at the bank, accept
// the terms, save. It reads only the account, so the creative side never sees
// the paid pitch price, which stays cut (URG-319).

import { useState } from 'react';
import { PitchTerms } from '@/components/pitching/PitchTerms';
import { CURATOR_TERMS, type TermsClause } from '@/lib/pitch-payment-terms';
import { isValidNubanAccountNumber } from '@/lib/pitch-payments';
import {
  ACCEPT_CURATOR_TERMS,
  ADD_BANK_ACCOUNT,
  EARNINGS_EMPTY,
  NAME_CHECK_NO,
  NAME_CHECK_YES,
  NAME_MISMATCH,
  accountLive,
  nameCheckQuestion,
} from '@/lib/pitch-payment-copy';
import {
  loadPayoutBanks,
  removePayoutAccount,
  resolvePayoutAccount,
  savePayoutAccount,
} from '@/lib/pitch-payments-client';
import type { PaystackBank } from '@/lib/paystack-server';
import type { CuratorPayoutAccount } from '@/types/pitch-payments';

export const inputClass =
  'h-11 w-full rounded-xl border border-stroke-control bg-bg-base px-3 text-sm text-content-primary placeholder:text-content-tertiary focus:border-brand focus:outline-none';
export const primaryButtonClass =
  'inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-content-inverse transition-colors hover:bg-brand-hover disabled:opacity-50';
export const secondaryButtonClass =
  'inline-flex h-10 items-center justify-center rounded-xl border border-stroke-default px-4 text-sm font-semibold text-content-secondary transition-colors hover:border-stroke-strong hover:text-content-primary disabled:opacity-50';

type BankWizardStep = 'idle' | 'form' | 'confirm' | 'terms';

/** 'desk' is the card beside the history on a computer (#1237). */
export type SectionVariant = 'phone' | 'desk';

export const DESK_CARD = 'space-y-3 rounded-2xl border border-stroke-control bg-bg-surface/60 shadow-[0_6px_18px_rgb(0_0_0/0.06)] backdrop-blur-sm p-5';
export const PHONE_CARD = 'space-y-3 rounded-xl border border-stroke-control bg-bg-surface/60 shadow-[0_6px_18px_rgb(0_0_0/0.06)] backdrop-blur-sm p-4';
export const DESK_TITLE = 'text-[13px] font-semibold text-content-primary';
export const PHONE_TITLE = 'text-[11px] uppercase tracking-[0.16em] text-content-tertiary';

/** Bank account: add, confirm the name at the bank, accept the terms, save. */
export function PayoutAccountSection({
  account,
  onSaved,
  variant = 'phone',
  emptyLine = EARNINGS_EMPTY,
  terms = CURATOR_TERMS,
  acceptLabel = ACCEPT_CURATOR_TERMS,
}: {
  account: CuratorPayoutAccount | null;
  /** The terms shown and accepted. Creatives get the Creative Terms (#1560). */
  terms?: { version: string; title: string; clauses: TermsClause[] };
  acceptLabel?: string;
  /** The line above Add bank account. A creative's says what they are paid for. */
  emptyLine?: string;
  onSaved: () => void;
  variant?: SectionVariant;
}) {
  const isDesk = variant === 'desk';
  const [step, setStep] = useState<BankWizardStep>('idle');
  const [banks, setBanks] = useState<PaystackBank[] | null>(null);
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [resolvedName, setResolvedName] = useState('');
  const [resolvedBankName, setResolvedBankName] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setStep('idle');
    setBankCode('');
    setAccountNumber('');
    setResolvedName('');
    setResolvedBankName('');
    setAccepted(false);
    setError('');
  };

  const openForm = async () => {
    setError('');
    setStep('form');
    if (!banks) {
      const result = await loadPayoutBanks();
      if (result.ok) setBanks(result.data.banks);
      else setError(result.error);
    }
  };

  const check = async () => {
    setError('');
    if (!bankCode) {
      setError('Pick your bank.');
      return;
    }
    if (!isValidNubanAccountNumber(accountNumber)) {
      setError('Enter your 10-digit account number.');
      return;
    }
    setIsBusy(true);
    try {
      const result = await resolvePayoutAccount(bankCode, accountNumber);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setResolvedName(result.data.accountName);
      setResolvedBankName(result.data.bankName);
      setStep('confirm');
    } finally {
      setIsBusy(false);
    }
  };

  const save = async () => {
    if (!accepted) {
      setError('Read and accept the Curator Terms to get paid.');
      return;
    }
    setError('');
    setIsBusy(true);
    try {
      const result = await savePayoutAccount({
        bankCode,
        accountNumber,
        termsVersion: terms.version,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      reset();
      onSaved();
    } finally {
      setIsBusy(false);
    }
  };

  const remove = async () => {
    setError('');
    setIsBusy(true);
    try {
      const result = await removePayoutAccount();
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
      <p className={isDesk ? DESK_TITLE : PHONE_TITLE}>{isDesk ? 'Paid into' : 'Bank account'}</p>

      {step === 'idle' ? (
        account && isDesk ? (
          // On a computer, Remove sits inside Change, so it is never one click
          // from cutting off the money.
          <div className="space-y-2">
            <p
              className={`text-sm ${
                account.status === 'needs_review' ? 'text-status-warning' : 'text-content-primary'
              }`}
            >
              {account.status === 'needs_review'
                ? NAME_MISMATCH
                : `${account.bankName} ending ${account.accountLast4}`}
            </p>
            <button
              type="button"
              onClick={() => void openForm()}
              className="motion-focus text-[13px] font-semibold text-brand underline underline-offset-[3px]"
            >
              Change
            </button>
          </div>
        ) : account ? (
          <div className="space-y-3">
            <p
              className={`text-sm ${
                account.status === 'needs_review' ? 'text-status-warning' : 'text-content-primary'
              }`}
            >
              {account.status === 'needs_review'
                ? NAME_MISMATCH
                : accountLive(account.bankName, account.accountLast4)}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void openForm()} className={secondaryButtonClass}>
                Change bank account
              </button>
              <button type="button" onClick={() => void remove()} disabled={isBusy} className={secondaryButtonClass}>
                Remove
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-content-secondary">{emptyLine}</p>
            <button type="button" onClick={() => void openForm()} className={primaryButtonClass}>
              {ADD_BANK_ACCOUNT}
            </button>
          </div>
        )
      ) : null}

      {step === 'form' ? (
        <div className="space-y-3">
          <select
            value={bankCode}
            onChange={(event) => setBankCode(event.target.value)}
            className={inputClass}
          >
            <option value="">Pick your bank</option>
            {(banks || []).map((bank) => (
              <option key={bank.code} value={bank.code}>
                {bank.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            inputMode="numeric"
            maxLength={10}
            value={accountNumber}
            onChange={(event) => setAccountNumber(event.target.value.replace(/\D/g, ''))}
            placeholder="10-digit account number"
            className={inputClass}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void check()} disabled={isBusy} className={primaryButtonClass}>
              {isBusy ? 'Checking…' : 'Check account'}
            </button>
            {account ? (
              <button type="button" onClick={reset} className={secondaryButtonClass}>
                Cancel
              </button>
            ) : null}
          </div>
          {isDesk && account ? (
            <button
              type="button"
              onClick={() => void remove()}
              disabled={isBusy}
              className="motion-focus text-[13px] text-status-error hover:underline disabled:opacity-50"
            >
              Remove this bank account
            </button>
          ) : null}
        </div>
      ) : null}

      {step === 'confirm' ? (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-content-primary">{nameCheckQuestion(resolvedName)}</p>
          <p className="text-xs text-content-tertiary">{resolvedBankName}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setStep('terms')} className={primaryButtonClass}>
              {NAME_CHECK_YES}
            </button>
            <button type="button" onClick={() => setStep('form')} className={secondaryButtonClass}>
              {NAME_CHECK_NO}
            </button>
          </div>
        </div>
      ) : null}

      {step === 'terms' ? (
        <div className="space-y-3">
          <PitchTerms terms={terms} />
          <label className="flex items-start gap-2 text-sm text-content-secondary">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
              className="mt-0.5"
            />
            {acceptLabel}
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void save()}
              disabled={isBusy || !accepted}
              className={primaryButtonClass}
            >
              {isBusy ? 'Saving…' : 'Save bank account'}
            </button>
            <button type="button" onClick={() => setStep('confirm')} className={secondaryButtonClass}>
              Back
            </button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-status-error">
          {error}
        </p>
      ) : null}
    </section>
  );
}

