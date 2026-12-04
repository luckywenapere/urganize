'use client';

// Bring them in (#1516, page 8 of docs/mocks/onboarding-v4). Right after the
// roster is saved, each artist gets a sign-in link, already written up for
// WhatsApp. An artist link only shows that artist's work (artist_scope_id, the
// team logins of 2026-07-23). This is how Urganize spreads: every link is a
// new person seeing their own jobs. Skipping is always fine.
//
// Links are made when the page opens, not on the tap: a phone only opens
// WhatsApp from a tap if the link is already there.

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, MessageCircle, Plus } from '@/components/icons';
import { captureAnalyticsEvent } from '@/lib/analytics/client';
import { CAREER_TOTAL_PAGES, careerInviteMessage, careerNextLine, careerPageNumber, careerProgress, type CareerArtist } from '@/lib/career-onboarding';
import { whatsappShareUrl } from '@/lib/onboarding-flow';
import { initialsOf, primaryButtonClass, surfaceClass, textLinkClass } from './OnboardingFrame';
import { SHELL_CLASS, StepHeading, StepTop } from './ProjectSteps';
import { CareerArt } from './CareerArt';

export type SavedCareerArtist = CareerArtist & { artistId: string | null };

type LinkState = { url: string } | { error: true } | null;

const TEAM_KEY = '__team__';

async function mintLink(token: string, body: Record<string, string>): Promise<string> {
  const response = await fetch('/api/workspace/invite-link', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => ({}))) as { inviteUrl?: string };
  if (!response.ok || !payload.inviteUrl) throw new Error('no link');
  return payload.inviteUrl;
}

export function CareerInviteScreen({
  artists,
  solo,
  getToken,
  onDone,
}: {
  artists: SavedCareerArtist[];
  /** An artist account: one row, for their team rather than another artist. */
  solo: boolean;
  getToken: () => Promise<string>;
  onDone: (sent: number) => void;
}) {
  const [links, setLinks] = useState<Record<string, LinkState>>({});
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<string | null>(null);

  const rows = solo ? [] : artists.filter((artist) => artist.artistId);

  // One mint per page open. A ref, not a cleanup flag: React runs this effect
  // twice in development, and cancelling the first run would leave a second set
  // of links behind in Settings → Team.
  const minted = useRef(false);
  useEffect(() => {
    if (minted.current) return;
    minted.current = true;
    void (async () => {
      let token = '';
      try {
        token = await getToken();
      } catch {
        return;
      }
      const jobs: Array<Promise<void>> = rows.map(async (artist) => {
        const key = artist.artistId as string;
        try {
          const url = await mintLink(token, { artistId: key, label: artist.name.slice(0, 60) });
          setLinks((current) => ({ ...current, [key]: { url } }));
        } catch {
          setLinks((current) => ({ ...current, [key]: { error: true } }));
        }
      });
      jobs.push(
        (async () => {
          try {
            const url = await mintLink(token, { label: solo ? 'My team' : 'Team' });
            setLinks((current) => ({ ...current, [TEAM_KEY]: { url } }));
          } catch {
            setLinks((current) => ({ ...current, [TEAM_KEY]: { error: true } }));
          }
        })()
      );
      await Promise.all(jobs);
    })();
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markSent = (key: string, channel: 'whatsapp' | 'copy') => {
    setSent((current) => ({ ...current, [key]: true }));
    captureAnalyticsEvent({ name: 'onboarding_invite_sent', properties: { channel, scoped: key !== TEAM_KEY } });
  };

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      markSent(key, 'copy');
    } catch {
      setCopied(null);
    }
  };

  const teamMessage = (url: string) =>
    solo
      ? `I’ve put my music on Urganize. Your jobs are in it. Tap to join: ${url}`
      : `I’ve put our artists on Urganize. Your jobs are in it. Tap to join: ${url}`;

  const renderRow = ({ keyName, name, line, message, add }: { keyName: string; name: string; line: string; message: (url: string) => string; add?: boolean }) => {
    const state = links[keyName];
    const url = state && 'url' in state ? state.url : null;
    return (
      <li key={keyName} className={`${surfaceClass} flex min-w-0 items-center gap-3 rounded-xl p-3`}>
        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand/15 text-[12px] font-semibold text-brand">
          {add ? <Plus className="h-4 w-4" /> : initialsOf(name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-content-primary">{name}</span>
          <span className="block truncate text-[13px] text-content-secondary">{line}</span>
        </span>
        {sent[keyName] ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand/15 px-3 py-2 text-[13px] font-semibold text-brand">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            {copied === keyName ? 'Copied' : 'Sent'}
          </span>
        ) : url ? (
          <span className="flex shrink-0 items-center gap-1">
            <a
              href={whatsappShareUrl(message(url))}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => markSent(keyName, 'whatsapp')}
              className="motion-press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#1fa855] px-3.5 text-[13px] font-semibold text-white"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              WhatsApp
            </a>
            <button
              type="button"
              onClick={() => void copy(keyName, message(url))}
              aria-label={`Copy the link for ${name}`}
              className="grid h-10 w-10 place-items-center rounded-full text-content-secondary hover:bg-bg-hover"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
            </button>
          </span>
        ) : state && 'error' in state ? (
          <span className="shrink-0 text-[12.5px] text-content-secondary">Later, from Team</span>
        ) : (
          <span aria-hidden="true" className="h-10 w-24 shrink-0 animate-pulse rounded-full bg-bg-hover motion-reduce:animate-none" />
        )}
      </li>
    );
  };

  const sentCount = Object.values(sent).filter(Boolean).length;
  const firstArtist = rows[0];
  const firstUrl = firstArtist ? links[firstArtist.artistId as string] : null;

  return (
    <section aria-labelledby="career-invite" className={`${SHELL_CLASS} min-h-[calc(100dvh-7.5rem)] md:min-h-0`}>
      <StepTop pct={careerProgress('invite')} count={`${careerPageNumber('invite')}/${CAREER_TOTAL_PAGES}`} />
      <StepHeading
        id="career-invite"
        title="Bring them in."
        line={solo ? 'Your team sees their own jobs, so you stop sending reminders.' : 'Everyone sees their own jobs, so you stop sending reminders.'}
      />
      <ul className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-2">
        {rows.map((artist) =>
          renderRow({
            keyName: artist.artistId as string,
            name: artist.name,
            line: `Artist · ${careerNextLine(artist).replace(/^./, (c) => c.toLowerCase())}`,
            message: (url) => careerInviteMessage(artist, url),
          })
        )}
        {renderRow({
          keyName: TEAM_KEY,
          name: solo ? 'Your manager or team' : 'Add someone',
          line: solo ? 'Manager, producer, PR' : 'Road manager, DJ, PR',
          message: teamMessage,
          add: true,
        })}
      </ul>
      {firstArtist && firstUrl && 'url' in firstUrl ? (
        <figure className="ml-auto mt-4 w-[86%] rounded-2xl rounded-tr-md bg-[#d9fdd3] p-2 text-[#111b21] shadow-sm dark:bg-[#005c4b] dark:text-[#e9edef]">
          <figcaption className="sr-only">What {firstArtist.name} gets on WhatsApp</figcaption>
          <div className="overflow-hidden rounded-xl bg-white/70 px-3 py-2 dark:bg-black/20">
            <div className="text-[11px] opacity-60">team.urganize.app</div>
            <div className="text-[13px] font-semibold">Join {firstArtist.name} on Urganize</div>
          </div>
          <p className="px-1.5 pt-1.5 text-[13px] leading-snug">{careerInviteMessage(firstArtist, '').replace(/: $/, '.')}</p>
        </figure>
      ) : null}
      <CareerArt name="send" className="my-4 min-h-[40px]" />
      <div className="mt-2 grid gap-1">
        <button type="button" onClick={() => onDone(sentCount)} className={primaryButtonClass}>
          Continue
        </button>
        {sentCount === 0 ? (
          <button type="button" onClick={() => onDone(0)} className={`${textLinkClass} min-h-11 text-[15px] text-content-secondary`}>
            Later
          </button>
        ) : null}
      </div>
    </section>
  );
}
