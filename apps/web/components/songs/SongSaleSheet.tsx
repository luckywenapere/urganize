'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Music, Upload } from '@/components/icons';
import { SheetFrame, SONG_FILE_ACCEPT, STAGE_LINE, songAuthToken } from './SongSheets';
import { SellLockedSheet } from './SellLockedSheet';
import type { ArtistLock } from '@/lib/artist-verification';
import { priceHint } from '@/lib/fan-page-sale';
import { formatDuration, MAX_SONG_TITLE } from '@/lib/songs/rules';
import { fileSizeLabel, uploadSongFile, type SongUploadStage } from '@/lib/songs/upload';
import {
  nairaToKobo,
  saleLine,
  salesSentence,
  validateSongPrice,
} from '@/lib/song-sales';

// Direct to fan (#1544, mock docs/mocks/direct-to-fan). One sheet, four states:
//   price  - "Sell <song>": one price, one button (also Edit price)
//   bank   - first time only: where the money goes
//   review - the bank name is being checked by us
//   sales  - "12 fans bought it", who and when, copy link, edit or stop
//
// From a drop's Fan page (#1805) the song may not be uploaded, or not exist,
// yet: the price step then takes the file too, and saving goes back there. The
// link to share is the fan page's own, so this sheet offers no second one.

export type FanPageSaleOptions = {
  file: { fileName: string; durationSeconds: number | null } | null;
  /** A new song on an EP or album has no name to borrow. */
  askName: boolean;
  /** Set while the artist is not verified, so a new sale waits (#1853). */
  lock: ArtistLock | null;
  createSong: (title: string) => Promise<{ songId: string } | { error: string }>;
  onBack: () => void;
};

type Payout = { state: 'none' } | { state: 'needs_review' | 'active'; bankName: string; last4: string };
type Sale = { id: string; priceKobo: number; status: 'on' | 'off'; buyToken: string };
type Summary = { sold: number; earnedKobo: number; recent: Array<{ email: string; paidAt: string; priceKobo: number }> };
type View = 'loading' | 'price' | 'bank' | 'review' | 'sales';

const primary =
  'motion-press flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-content-primary px-5 text-sm font-semibold text-content-inverse transition-opacity duration-fast ease-standard hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50';
const outlineButton =
  'motion-press flex min-h-11 flex-1 items-center justify-center rounded-full border border-stroke-strong px-4 text-sm font-semibold text-content-primary hover:bg-bg-hover disabled:opacity-50';
const ghostButton =
  'motion-press flex min-h-11 flex-1 items-center justify-center rounded-full px-4 text-sm font-medium text-content-secondary hover:text-content-primary disabled:opacity-50';
const field =
  'min-h-11 w-full rounded-lg border border-stroke-control bg-bg-surface px-3 text-[15px] text-content-primary placeholder:text-content-tertiary focus:border-content-primary focus:outline-none';

async function call(path: string, init?: RequestInit) {
  const token = await songAuthToken();
  const response = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init?.headers || {}) },
  });
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: response.ok, status: response.status, body };
}

function shortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  const days = Math.floor((today.setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** The skeleton: grey shapes of the price step, never a spinner. */
function SaleSkeleton() {
  return (
    <div className="mt-5 space-y-3" aria-hidden>
      <div className="h-4 w-16 rounded-md bg-content-primary/10" />
      <div className="h-11 w-full rounded-lg bg-content-primary/10" />
      <div className="h-11 w-full rounded-full bg-content-primary/10" />
    </div>
  );
}

export function SongSaleSheet({
  songId: givenSongId,
  songTitle,
  onClose,
  fanPage,
}: {
  songId: string | null;
  songTitle: string;
  onClose: () => void;
  fanPage?: FanPageSaleOptions;
}) {
  const [songId, setSongId] = useState(givenSongId);
  const [view, setView] = useState<View>(givenSongId ? 'loading' : 'price');
  const [name, setName] = useState(fanPage?.askName ? '' : songTitle);
  const [picked, setPicked] = useState<File | null>(null);
  const [savedFile, setSavedFile] = useState(fanPage?.file ?? null);
  const [stage, setStage] = useState<SongUploadStage | null>(null);
  const [fraction, setFraction] = useState(0);
  const [uploadFailed, setUploadFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const working = useRef(false);
  const [sale, setSale] = useState<Sale | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [payout, setPayout] = useState<Payout>({ state: 'none' });
  const [price, setPrice] = useState('');
  const [banks, setBanks] = useState<Array<{ code: string; name: string }>>([]);
  const [bankCode, setBankCode] = useState('');
  const [account, setAccount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lock, setLock] = useState<ArtistLock | null>(givenSongId ? null : (fanPage?.lock ?? null));
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!givenSongId) return;
    const result = await call(`/api/songs/${givenSongId}/sale`);
    if (!result.ok) {
      setError(String(result.body.error || 'Could not load this. Try again.'));
      setView('price');
      return;
    }
    const nextSale = (result.body.sale as Sale | null) ?? null;
    setLock((result.body.lock as ArtistLock | null) ?? null);
    setSale(nextSale);
    setSummary((result.body.summary as Summary | null) ?? null);
    setPayout((result.body.payout as Payout) ?? { state: 'none' });
    setPrice(nextSale ? String(nextSale.priceKobo / 100) : '');
    setView(nextSale ? 'sales' : 'price');
  }, [givenSongId]);

  useEffect(() => {
    void load();
  }, [load]);

  const openBank = async () => {
    setView('bank');
    if (banks.length) return;
    const result = await call('/api/payouts/banks');
    if (result.ok) setBanks((result.body.banks as Array<{ code: string; name: string }>) || []);
    else setError(String(result.body.error || 'Could not load the banks.'));
  };

  /** The song's id once it exists and holds the picked file, or null (error shown). */
  const readySong = async (): Promise<string | null> => {
    let id = songId;
    if (!id && fanPage) {
      setStage('saving');
      const made = await fanPage.createSong(name.replace(/\s+/g, ' ').trim());
      if ('error' in made) {
        setError(made.error);
        return null;
      }
      id = made.songId;
      setSongId(id);
    }
    if (id && picked) {
      const outcome = await uploadSongFile({
        songId: id,
        token: await songAuthToken(),
        file: picked,
        onStage: (next, value) => {
          setStage(next);
          setFraction(value ?? 0);
        },
      });
      if (!outcome.ok) {
        setUploadFailed(true);
        setError(outcome.error);
        return null;
      }
      // Kept, so the bank step or a second try never uploads it twice.
      setSavedFile(outcome.file);
      setPicked(null);
    }
    return id;
  };

  const savePrice = async () => {
    if (working.current) return;
    setError('');
    setUploadFailed(false);
    // Checked before a long upload, not after it.
    const check = validateSongPrice(nairaToKobo(price) ?? 0);
    if (!check.ok) return setError(check.error);
    if (fanPage && !name.trim()) return setError('Give the song a name.');
    working.current = true;
    setBusy(true);
    try {
      const id = await readySong();
      setStage(null);
      if (id) await putPrice(id);
    } catch {
      setError('Could not reach Urganize. Check your network.');
    } finally {
      setStage(null);
      setBusy(false);
      working.current = false;
    }
  };

  const putPrice = async (id: string) => {
    const result = await call(`/api/songs/${id}/sale`, { method: 'PUT', body: JSON.stringify({ price }) });
    if (result.ok) {
      if (fanPage) return fanPage.onBack();
      await load();
      return;
    }
    if (result.body.code === 'needs_verification') return setLock(result.body.lock as ArtistLock);
    if (result.body.code === 'needs_bank') return void openBank();
    if (result.body.code === 'bank_review') return setView('review');
    setError(String(result.body.error || 'Could not save. Try again.'));
  };

  const saveBank = async () => {
    setBusy(true);
    setError('');
    const result = await call('/api/payouts/account', {
      method: 'POST',
      body: JSON.stringify({ bankCode, accountNumber: account }),
    });
    setBusy(false);
    if (!result.ok) return setError(String(result.body.error || 'Could not save your bank. Try again.'));
    const next = result.body.payout as Payout;
    setPayout(next);
    if (next.state === 'active') return void savePrice();
    setView('review');
  };

  const setStatus = async (status: 'on' | 'off') => {
    setBusy(true);
    setError('');
    const result = await call(`/api/songs/${songId}/sale`, { method: 'PATCH', body: JSON.stringify({ status }) });
    setBusy(false);
    if (result.body.code === 'needs_verification') return setLock(result.body.lock as ArtistLock);
    if (!result.ok) return setError(String(result.body.error || 'Could not change that. Try again.'));
    setSale((current) => (current ? { ...current, status } : current));
  };

  const copyLink = async () => {
    if (!sale) return;
    const url = `${window.location.origin}/buy/${sale.buyToken}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(url);
    }
  };

  const alert = error ? (
    <p role="alert" className="mt-3 break-all text-sm text-status-error">
      {error}
    </p>
  ) : null;

  if (lock) {
    return <SellLockedSheet lock={lock} songTitle={name.trim() || songTitle} onClose={onClose} onBack={fanPage?.onBack} />;
  }

  if (view === 'bank') {
    return (
      <SheetFrame label="Where should the money go?" sub="Each sale goes straight to this account. We only ask once." onClose={onClose} onBack={fanPage?.onBack}>
        <div className="mt-5 space-y-3">
          <label className="block">
            <span className="sr-only">Bank</span>
            <select value={bankCode} onChange={(event) => setBankCode(event.target.value)} className={field} disabled={busy}>
              <option value="">Bank</option>
              {banks.map((bank) => (
                <option key={bank.code} value={bank.code}>
                  {bank.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="sr-only">Account number</span>
            <input
              inputMode="numeric"
              autoComplete="off"
              maxLength={10}
              placeholder="Account number"
              value={account}
              onChange={(event) => setAccount(event.target.value.replace(/\D/g, ''))}
              className={field}
              disabled={busy}
            />
          </label>
          {alert}
          <button type="button" onClick={() => void saveBank()} disabled={busy || !bankCode || account.length !== 10} className={primary}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            Save
          </button>
        </div>
      </SheetFrame>
    );
  }

  if (view === 'review') {
    const bank = payout.state === 'none' ? '' : `${payout.bankName} ending ${payout.last4}`;
    return (
      <SheetFrame label="We are checking your bank" sub="The name at the bank does not match your profile, so we look before money goes to it. This is usually done the same day." onClose={onClose} onBack={fanPage?.onBack}>
        {bank ? <p className="mt-4 text-sm text-content-secondary">{bank}</p> : null}
        <button type="button" onClick={onClose} className={`${primary} mt-5`}>
          Done
        </button>
      </SheetFrame>
    );
  }

  if (view === 'sales' && sale) {
    const sentence = salesSentence(summary?.sold ?? 0, summary?.earnedKobo ?? 0);
    const paused = sale.status === 'off';
    return (
      <SheetFrame label={paused ? 'Not on sale right now' : sentence.title} sub={paused ? 'The link stays the same. Start selling again any time.' : sentence.body} onClose={onClose} onBack={fanPage?.onBack}>
        <p className="mt-4 text-sm text-content-secondary">{saleLine(sale.priceKobo, summary?.sold ?? 0)}</p>
        {summary?.recent.length ? (
          <ul className="mt-3 divide-y divide-stroke-default" aria-label="Who bought it">
            {summary.recent.slice(0, 10).map((row, index) => (
              <li key={`${row.paidAt}-${index}`} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="truncate text-content-primary">{row.email}</span>
                <span className="shrink-0 text-content-secondary">{shortDate(row.paidAt)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {alert}
        <div className="mt-5 space-y-2">
          {paused ? (
            <button type="button" onClick={() => void setStatus('on')} disabled={busy} className={primary}>
              Start selling again
            </button>
          ) : fanPage ? null : (
            <button type="button" onClick={() => void copyLink()} className={primary}>
              {copied ? 'Link copied' : 'Copy link'}
            </button>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setError('');
                setView('price');
              }}
              disabled={busy}
              className={outlineButton}
            >
              Edit price
            </button>
            {paused ? null : (
              <button type="button" onClick={() => void setStatus('off')} disabled={busy} className={ghostButton}>
                Stop selling
              </button>
            )}
          </div>
        </div>
      </SheetFrame>
    );
  }

  return (
    <SheetFrame
      label={fanPage?.askName ? 'Sell a song' : `Sell ${songTitle}`}
      sub="Fans pay once and download the MP3. You keep the whole price."
      onClose={stage ? () => undefined : onClose}
      onBack={stage ? undefined : fanPage?.onBack}
    >
      {view === 'loading' ? (
        <SaleSkeleton />
      ) : (
        <form
          className="mt-5 space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void savePrice();
          }}
        >
          {fanPage ? (
            <div className="space-y-4 pb-2">
              {fanPage.askName ? (
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-content-primary">Song name</span>
                  <input
                    value={name}
                    maxLength={MAX_SONG_TITLE}
                    onChange={(event) => setName(event.target.value)}
                    disabled={busy || Boolean(songId)}
                    className={field}
                  />
                </label>
              ) : null}
              <input
                ref={inputRef}
                type="file"
                accept={SONG_FILE_ACCEPT}
                aria-label="Song file"
                className="hidden"
                onChange={(event) => {
                  const next = event.target.files?.[0];
                  event.target.value = '';
                  if (!next) return;
                  setPicked(next);
                  setError('');
                  setUploadFailed(false);
                }}
              />
              {picked || savedFile ? (
                <div className="flex items-center gap-3 rounded-xl border border-stroke-default p-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-bg-hover text-content-primary">
                    <Music className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] text-content-primary">{picked?.name ?? savedFile?.fileName}</span>
                    <span className="block text-[13px] text-content-secondary">
                      {picked ? fileSizeLabel(picked.size) : ['Ready', formatDuration(savedFile?.durationSeconds)].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  {busy ? null : (
                    <button
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      aria-label="Change the song file"
                      className="motion-press min-h-11 shrink-0 rounded-full border border-stroke-strong px-4 text-sm font-semibold text-content-primary hover:bg-bg-hover"
                    >
                      Change
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    const next = event.dataTransfer.files?.[0];
                    if (next) setPicked(next);
                  }}
                  className="motion-focus flex w-full flex-col items-center gap-1 rounded-xl border border-dashed border-stroke-control px-4 py-7 text-center"
                >
                  <Upload className="mb-1 h-5 w-5 text-content-primary" aria-hidden />
                  <span className="text-[15px] font-semibold text-content-primary">Choose the song file</span>
                  <span className="text-[13px] text-content-secondary">MP3 or WAV</span>
                </button>
              )}
            </div>
          ) : null}
          <label htmlFor="song-price" className="block text-sm font-medium text-content-primary">
            Price
          </label>
          <div className="flex min-h-11 items-center gap-2 rounded-lg border border-stroke-control bg-bg-surface px-3 focus-within:border-content-primary">
            <span className="text-content-secondary" aria-hidden>
              ₦
            </span>
            <input
              id="song-price"
              autoFocus={!fanPage}
              inputMode="numeric"
              value={price}
              placeholder="500"
              className="min-h-11 w-full bg-transparent text-[15px] text-content-primary placeholder:text-content-tertiary focus:outline-none"
              onChange={(event) => setPrice(event.target.value.replace(/[^\d]/g, ''))}
              disabled={busy}
            />
          </div>
          <p className="text-[13px] text-content-secondary">
            {priceHint(price)}
          </p>
          {stage ? (
            <p role="status" className="pt-2 text-sm text-content-primary">
              {STAGE_LINE[stage]}
              {stage === 'compressing' ? ` ${Math.round(fraction * 100)}%` : ''}. Keep this open.
            </p>
          ) : null}
          {alert}
          <button
            type="submit"
            disabled={busy || !price || Boolean(fanPage && !picked && !savedFile)}
            className={`${primary} !mt-4`}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {sale ? 'Save' : uploadFailed ? 'Try again' : 'Start selling'}
          </button>
        </form>
      )}
    </SheetFrame>
  );
}
