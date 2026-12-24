'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@urganize/ui';

import { DialogPanel } from '@/components/shared/DialogPanel';
import { lockBodyScroll } from '@/lib/body-scroll-lock';

/**
 * One permission question: what is asked, "Not now" and "Agree". Used by the
 * whole-app AI question and the Google voice one, so they look the same.
 *
 * Portalled to document.body (AppShell's lazy-fade transform breaks
 * `position: fixed` for descendants), body scroll locked while open. Escape and
 * a tap outside both mean "Not now". Mount it only while it is open.
 */
export function ConsentDialog({
  icon,
  title,
  children,
  agreeLabel,
  declineLabel,
  onAgree,
  onDecline,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  agreeLabel: string;
  declineLabel: string;
  /** Saves the answer. A throw is shown and the question stays open. */
  onAgree: () => Promise<void>;
  onDecline: () => void;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => lockBodyScroll(), []);

  const agree = async () => {
    setIsSaving(true);
    setError('');
    try {
      await onAgree();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save that. Try again.');
      setIsSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[175] flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) onDecline();
      }}
    >
      <DialogPanel
        label={title}
        onClose={() => onDecline()}
        className="flex w-full max-w-md flex-col gap-4 rounded-t-2xl border-t border-stroke-strong bg-bg-surface p-6 shadow-[0_28px_80px_-38px_rgb(var(--shadow-ink)/calc(0.68*var(--shadow-alpha-scale)))] sm:rounded-2xl sm:border"
      >
        <span className="grid h-9 w-9 place-items-center rounded-full bg-brand/10 text-brand">
          {icon}
        </span>
        <h2 className="font-display text-section text-content-primary">{title}</h2>
        <div className="flex flex-col gap-3 text-sm leading-6 text-content-secondary">
          {children}
        </div>
        {error ? (
          <p role="alert" className="text-sm text-status-error">
            {error}
          </p>
        ) : null}
        <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={() => onDecline()} className="justify-center">
            {declineLabel}
          </Button>
          <Button
            type="button"
            onClick={() => void agree()}
            isLoading={isSaving}
            data-autofocus
            className="justify-center"
          >
            {agreeLabel}
          </Button>
        </div>
      </DialogPanel>
    </div>,
    document.body
  );
}
