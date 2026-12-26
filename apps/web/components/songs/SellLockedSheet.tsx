'use client';

import { useState } from 'react';
import { VerifyArtistSheet } from '@/components/artists/VerifyArtistSheet';
import { sellLockCopy, type ArtistLock } from '@/lib/artist-verification';
import { SheetFrame } from './SongSheets';

// Selling before the artist is verified (#1853): why it waits, and the one
// thing to do. The proof sheet opens over this one, which stays mounted.
export function SellLockedSheet({
  lock,
  songTitle,
  onClose,
  onBack,
}: {
  lock: ArtistLock;
  songTitle: string;
  onClose: () => void;
  onBack?: () => void;
}) {
  const [status, setStatus] = useState(lock.status);
  const [proving, setProving] = useState(false);
  const copy = sellLockCopy({ ...lock, status }, songTitle);
  return (
    <>
      <SheetFrame label={copy.title} sub={copy.body} onClose={proving ? () => undefined : onClose} onBack={onBack}>
        <div className="mt-5 space-y-2">
          {copy.canSendProof ? (
            <button
              type="button"
              onClick={() => setProving(true)}
              className="motion-press flex min-h-11 w-full items-center justify-center rounded-full bg-content-primary px-5 text-sm font-semibold text-content-inverse hover:opacity-90"
            >
              Send proof
            </button>
          ) : null}
          <button
            type="button"
            onClick={onBack ?? onClose}
            className="motion-press flex min-h-11 w-full items-center justify-center rounded-full border border-stroke-strong px-4 text-sm font-semibold text-content-primary hover:bg-bg-hover"
          >
            {copy.canSendProof ? 'Not now' : 'Done'}
          </button>
        </div>
      </SheetFrame>
      {proving ? (
        <VerifyArtistSheet
          artistId={lock.artistId}
          artistName={lock.artistName}
          onSent={() => setStatus((current) => (current === 'taken_down' ? current : 'checking'))}
          onClose={() => setProving(false)}
        />
      ) : null}
    </>
  );
}
