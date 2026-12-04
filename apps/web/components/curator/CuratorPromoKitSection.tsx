'use client';

// "Your promo kit": posts made for this curator, with their own link on them,
// to post where artists follow them (issue #1503). The files are made in a
// batch outside the app (lib/curator-promo-kit.ts), so a new kit shows "being
// made" until the next batch, and the card says so plainly.

import { useEffect, useState } from 'react';
import { CopyLinkButton } from '@/components/shared/CopyLinkButton';
import { Download } from '@/components/icons';
import { supabase } from '@/lib/supabase/client';
import { useCuratorStore } from '@/stores/useCuratorStore';
import type { PromoKitKind } from '@/lib/curator-promo-kit';

type KitFile = { kind: PromoKitKind; url: string; downloadUrl: string };
type Kit =
  | { state: 'unpublished' }
  | { state: 'ready' | 'making'; files: KitFile[]; caption: string; link: string };

const LABELS: Record<PromoKitKind, string> = { video: 'Video', story: 'Story', post: 'Post' };

const buttonClass =
  'inline-flex h-9 items-center gap-2 rounded-lg border border-stroke-default px-3 text-sm text-content-primary transition-colors hover:bg-bg-elevated';

export function CuratorPromoKitSection() {
  const profile = useCuratorStore((state) => state.profile);
  const slug = profile?.slug || '';
  const live = Boolean(profile?.publishedAt);

  const [kit, setKit] = useState<Kit | null>(null);
  const [failed, setFailed] = useState(false);

  // Asked again whenever the link or its live state changes: a kit belongs to
  // one link.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const response = await fetch('/api/curator/promo-kit', {
          headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
          cache: 'no-store',
        });
        if (!response.ok) throw new Error(String(response.status));
        const body = (await response.json()) as Kit;
        if (!cancelled) {
          setKit(body);
          setFailed(false);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, live]);

  // Loading: hold the card's place so the form below does not jump down.
  if (profile && live && !kit && !failed) {
    return (
      <section
        aria-hidden
        className="rounded-xl border border-stroke-control bg-bg-surface/60 p-4 shadow-[0_6px_18px_rgb(0_0_0/0.06)] backdrop-blur-sm"
      >
        <div className="h-4 w-28 animate-pulse rounded bg-stroke-strong" />
        <div className="mt-2 h-4 w-3/4 animate-pulse rounded bg-stroke-strong" />
        <div className="mt-4 grid grid-cols-3 items-end gap-3">
          <div className="aspect-[9/16] animate-pulse rounded-xl bg-stroke-strong" />
          <div className="aspect-[9/16] animate-pulse rounded-xl bg-stroke-strong" />
          <div className="aspect-square animate-pulse rounded-xl bg-stroke-strong" />
        </div>
        <div className="mt-4 h-16 animate-pulse rounded-lg bg-stroke-strong" />
      </section>
    );
  }

  if (!profile || !live || !kit || kit.state === 'unpublished') {
    return failed && live ? (
      <section className="rounded-xl border border-stroke-control bg-bg-surface/60 p-4 shadow-[0_6px_18px_rgb(0_0_0/0.06)] backdrop-blur-sm">
        <h2 className="text-sm font-medium text-content-primary">Your promo kit</h2>
        <p role="alert" className="mt-1 text-sm text-status-error">
          Could not load your promo kit. Refresh the page to try again.
        </p>
      </section>
    ) : null;
  }

  const downloadAll = () => {
    // One at a time, a moment apart: browsers block several downloads fired in
    // the same instant.
    kit.files.forEach((file, index) => {
      window.setTimeout(() => {
        const link = document.createElement('a');
        link.href = file.downloadUrl;
        link.rel = 'noopener';
        document.body.appendChild(link);
        link.click();
        link.remove();
      }, index * 700);
    });
  };

  return (
    <section className="rounded-xl border border-stroke-control bg-bg-surface/60 p-4 shadow-[0_6px_18px_rgb(0_0_0/0.06)] backdrop-blur-sm">
      <h2 className="text-sm font-medium text-content-primary">Your promo kit</h2>
      <p className="mt-1 text-sm text-content-secondary">
        Posts made for you with your link on them. Post them where artists follow you.
      </p>

      {kit.state === 'making' ? (
        <p className="mt-4 rounded-lg border border-stroke-subtle bg-bg-base px-3 py-3 text-sm text-content-secondary">
          Your video and pictures are being made with your name and link on them. They will show up
          here within a day. You can post the caption below in the meantime.
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-3 items-end gap-3">
          {kit.files.map((file) => (
            <figure key={file.kind} className="min-w-0">
              {file.kind === 'video' ? (
                <video
                  // #t=1 shows a frame from the hook instead of a black tile before play.
                  src={`${file.url}#t=1`}
                  controls
                  playsInline
                  preload="metadata"
                  className="aspect-[9/16] w-full rounded-xl border border-stroke-default bg-black object-cover"
                  aria-label="Your promo video"
                />
              ) : (
                // A signed URL that expires: next/image would cache it past its life.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={file.url}
                  alt={file.kind === 'story' ? 'Your story picture' : 'Your post picture'}
                  className={`w-full rounded-xl border border-stroke-default object-cover ${
                    file.kind === 'story' ? 'aspect-[9/16]' : 'aspect-square'
                  }`}
                />
              )}
              <figcaption className="mt-2 flex items-center justify-between gap-2 text-xs text-content-secondary">
                <span>{LABELS[file.kind]}</span>
                <a
                  href={file.downloadUrl}
                  className="inline-flex min-h-6 items-center rounded px-1 text-content-primary underline-offset-2 hover:underline"
                  aria-label={`Save the ${LABELS[file.kind].toLowerCase()}`}
                >
                  Save
                </a>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      <p className="mt-4 rounded-lg border border-stroke-subtle bg-bg-base px-3 py-3 text-sm text-content-primary">
        {kit.caption}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {kit.state === 'ready' ? (
          <button type="button" onClick={downloadAll} className={buttonClass}>
            <Download className="h-4 w-4" aria-hidden />
            Download all
          </button>
        ) : null}
        <CopyLinkButton value={kit.caption} label="Copy caption" />
      </div>
    </section>
  );
}
