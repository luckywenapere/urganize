'use client';

// New project (#854, spec S4): "What are you working on?" with three cards.
// The New project card is open when the team has nothing: stage first, then
// artist, kind, an optional name and only what that stage needs, with a live
// preview. Since #1412 (27 Nov 2026) this is the first screen after the
// account (the heading said "Nothing here yet." while a team step came before
// it), and the form opens with a release day already picked.
// Plus Bring in released music (the artist import, as a sheet) and Invite
// your team. Under the heading, a still of what adding a project gets you
// (#1008). The page owns saving; this owns the form, the sheets and copy.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MUSIC_KIND_LABELS,
  MUSIC_STAGES,
  NEW_PROJECT_HEADING,
  defaultMusicForm,
  type MusicForm,
  type TeamSummary,
  type TeamWhoFor,
} from '@/lib/onboarding-flow';
import { lagosToday } from '@/lib/next-records';
import { captureAnalyticsEvent } from '@/lib/analytics/client';
import { clearPendingImports, readPendingImports } from '@/lib/artist-import/pending';
import { FirstProjectStill } from './FirstProjectStill';
import { ProjectSteps } from './ProjectSteps';
import { OnboardingArtistImportStep } from './OnboardingArtistImportStep';
import {
  AccountChip,
  ActionCard,
  Heading,
  Lede,
  Sheet,
  Split,
  chipClass,
  errorTextClass,
  hintClass,
  icons,
  inputClass,
  labelClass,
  primaryButtonClass,
  surfaceClass,
  textLinkClass,
} from './OnboardingFrame';

const FORM_KEY_PREFIX = 'urganize.onboarding.music.';

/** Their saved answers, over the form a new project opens with (a release day already picked). */
function loadForm(userId: string, today: string): MusicForm {
  const start = defaultMusicForm(today);
  try {
    const raw = window.sessionStorage.getItem(FORM_KEY_PREFIX + userId);
    if (!raw) return start;
    return { ...start, ...(JSON.parse(raw) as Partial<MusicForm>) };
  } catch {
    return start;
  }
}

function saveForm(userId: string, form: MusicForm): void {
  try {
    window.sessionStorage.setItem(FORM_KEY_PREFIX + userId, JSON.stringify(form));
  } catch {
    // Answers just are not kept across a reload.
  }
}

export function clearSavedMusicForm(userId: string): void {
  try {
    window.sessionStorage.removeItem(FORM_KEY_PREFIX + userId);
  } catch {
    // Nothing to clear.
  }
}

const formatDay = (ymd: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return '';
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

/** The three cards' words, in one place so the loading skeleton below holds the same room for them. */
const CARD_COPY = {
  project: { title: 'New project', line: 'Any stage, even just an idea.' },
  bringIn: { title: 'Bring in released music', line: "Type an artist's name. We pull in their releases." },
  invite: { title: 'Invite your team', line: "They see what's theirs to do." },
} as const;

const PULSE = 'animate-pulse rounded-full bg-bg-hover';

/**
 * Words as blocks. The real words are there, unseen, so the block is exactly
 * as tall as the text will be at any width, wrapped or not. One bar sits on
 * the first line, and a second shows only when the words take two lines (it
 * is clipped away otherwise). `lineHeight` is the text's line height in px.
 */
function GhostText({
  text,
  className,
  lineHeight,
  barHeight,
  width,
}: {
  text: string;
  className: string;
  lineHeight: number;
  barHeight: number;
  width: string;
}) {
  const top = (lineHeight - barHeight) / 2;
  return (
    <span className={`relative block overflow-hidden ${className}`}>
      <span className="invisible">{text}</span>
      <span className={`absolute left-0 max-w-full ${width} ${PULSE}`} style={{ top, height: barHeight }} />
      <span className={`absolute left-0 w-1/3 ${PULSE}`} style={{ top: top + lineHeight, height: barHeight }} />
    </span>
  );
}

/** A row-shaped card as blocks: the 40px tile and its two lines. */
function CardRowSkeleton({ copy }: { copy: { title: string; line: string } }) {
  return (
    <div className="flex min-h-16 items-center gap-3 px-3.5 py-3">
      <span className="h-10 w-10 shrink-0 animate-pulse rounded-lg bg-bg-hover" />
      <span className="min-w-0 flex-1">
        <GhostText text={copy.title} className="text-[15px] font-semibold" lineHeight={22.5} barHeight={14} width="w-28" />
        <GhostText text={copy.line} className="text-[13px]" lineHeight={19.5} barHeight={10} width="w-44" />
      </span>
      {/* The chevron's room, so the words wrap where the real card's do. */}
      <span className="w-4 shrink-0" />
    </div>
  );
}

/**
 * The cards of this screen while the page finds out who just signed in (#1412:
 * this screen now comes straight after the account, so its loading state is
 * the one a new person sees). The same blocks in the same order as the screen
 * with no stage picked: the New project card (its header, "Where is it now?",
 * one row per stage, Add it and its line), the two cards under it, and Skip.
 * When the screen changes, change this with it.
 */
export function NewProjectCardsSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">
        <div className={`${surfaceClass} overflow-clip`}>
          {/* The open card's header has no chevron. */}
          <div className="flex min-h-16 items-center gap-3 px-3.5 py-3">
            <span className="h-10 w-10 shrink-0 animate-pulse rounded-lg bg-bg-hover" />
            <span className="min-w-0 flex-1">
              <GhostText text={CARD_COPY.project.title} className="text-[15px] font-semibold" lineHeight={22.5} barHeight={14} width="w-28" />
              <GhostText text={CARD_COPY.project.line} className="text-[13px]" lineHeight={19.5} barHeight={10} width="w-44" />
            </span>
          </div>
          <div className="px-4 pb-4">
            <div className="mt-3.5">
              <GhostText text="Where is it now?" className={labelClass} lineHeight={20.25} barHeight={12} width="w-28" />
              <div className="relative grid gap-1.5">
                <span className="absolute bottom-6 left-[23px] top-6 w-[1.5px] bg-stroke-control" />
                {MUSIC_STAGES.map((item) => (
                  <div key={item.value} className="relative flex min-h-12 items-center gap-3 py-2 pl-3.5 pr-3">
                    <span className="relative z-[1] h-5 w-5 shrink-0 rounded-full border-[1.5px] border-stroke-control bg-bg-surface" />
                    <span className="min-w-0 flex-1">
                      <GhostText text={item.label} className="text-[15px] font-medium" lineHeight={22.5} barHeight={14} width="w-32" />
                      <GhostText text={item.line} className="text-[12.5px]" lineHeight={18.75} barHeight={10} width="w-44" />
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="-mx-4 -mb-4 mt-4 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pt-3 md:m-0 md:mt-4 md:p-0">
              <div className="h-12 animate-pulse rounded-full bg-bg-hover" />
              <div className="mt-2 flex h-5 items-center justify-center">
                <span className={`h-3 w-36 ${PULSE}`} />
              </div>
            </div>
          </div>
        </div>
        <div className={`${surfaceClass} mt-2.5 overflow-clip`}>
          <CardRowSkeleton copy={CARD_COPY.bringIn} />
        </div>
        <div className={`${surfaceClass} mt-2.5 overflow-clip`}>
          <CardRowSkeleton copy={CARD_COPY.invite} />
        </div>
        <div className="mt-5 flex h-5 items-center justify-center">
          <span className={`h-3 w-24 ${PULSE}`} />
        </div>
      </div>
    </div>
  );
}

export type NewProjectSubmitState =
  | { kind: 'idle' }
  | { kind: 'busy'; label: string }
  | { kind: 'offline' }
  | { kind: 'error'; message: string; artistLimit?: boolean };

export function NewProjectScreen({
  userId,
  account,
  teams,
  selectedTeamId,
  onSelectTeam,
  joined,
  whoFor: _whoFor,
  submit,
  onSubmit,
  onSkip,
  onAskInvite,
  onOpenRollout,
  getToken,
  onTeamChanged,
}: {
  userId: string;
  account: { name: string; email: string; onLogout: () => void };
  teams: TeamSummary[];
  selectedTeamId: string | null;
  onSelectTeam: (workspaceId: string) => void;
  /** They joined this team as a Manager: show the team's work first. */
  joined: boolean;
  whoFor: TeamWhoFor | null;
  submit: NewProjectSubmitState;
  onSubmit: (form: MusicForm) => void;
  onSkip: () => void;
  onAskInvite: () => void;
  onOpenRollout: (releaseId: string) => void;
  getToken: () => Promise<string>;
  /** Something changed in the team (artists brought in). */
  onTeamChanged: () => void;
}) {
  const today = useMemo(() => lagosToday(), []);
  const [form, setForm] = useState<MusicForm>(() => defaultMusicForm(today));
  const [formOpen, setFormOpen] = useState(true);
  const [sheet, setSheet] = useState<'import' | 'invite' | null>(null);
  const [teamMenuOpen, setTeamMenuOpen] = useState(false);
  const [imported, setImported] = useState('');
  const [invited, setInvited] = useState('');
  const hydrated = useRef(false);

  const team =teams.find((item) => item.workspaceId === selectedTeamId) ?? teams[0] ?? null;
  const writableTeams = teams.filter((item) => item.canAdd);

  useEffect(() => {
    setForm(loadForm(userId, today));
    hydrated.current = true;
  }, [userId, today]);

  useEffect(() => {
    if (hydrated.current) saveForm(userId, form);
  }, [form, userId]);

  // A Manager who joined sees the team's work first, with the form closed.
  useEffect(() => {
    setFormOpen(!(joined && (team?.rolloutCount ?? 0) > 0));
  }, [joined, team?.workspaceId, team?.rolloutCount]);

  useEffect(() => {
    captureAnalyticsEvent({ name: 'onboarding_music_viewed', properties: { teams: teams.length, joined } });
    // Once per arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const busy = submit.kind === 'busy';
  const suggestions = (team?.artists ?? []).map((artist) => artist.name);
  const teamName = team?.name || 'your team';
  const showTeamMenu = writableTeams.length >= 2;
  const isOwnTeam = Boolean(team?.isOwn);
  const showingTeamWork = joined && (team?.rolloutCount ?? 0) > 0;

  const teamPicker = showTeamMenu ? (
    <span className="relative inline-block">
      <button
        type="button"
        onClick={() => setTeamMenuOpen((open) => !open)}
        aria-haspopup="listbox"
        aria-expanded={teamMenuOpen}
        className="relative inline-flex min-h-8 items-center gap-1 rounded-full border border-stroke-control bg-bg-hover px-2.5 font-semibold text-content-primary after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-['']"
      >
        {teamName}
        {icons.chevronDown}
      </button>
      {teamMenuOpen ? (
        <span
          role="listbox"
          aria-label="Team"
          className="absolute left-0 top-full z-20 mt-1.5 block min-w-[220px] rounded-xl border border-stroke-control bg-bg-surface p-1 shadow-lg"
        >
          {writableTeams.map((item) => (
            <button
              key={item.workspaceId}
              type="button"
              role="option"
              aria-selected={item.workspaceId === team?.workspaceId}
              onClick={() => {
                onSelectTeam(item.workspaceId);
                setTeamMenuOpen(false);
              }}
              className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm text-content-primary hover:bg-bg-hover"
            >
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
              {item.workspaceId === team?.workspaceId ? <span className="text-brand">{icons.check}</span> : null}
            </button>
          ))}
        </span>
      ) : null}
    </span>
  ) : (
    <b className="font-semibold text-content-primary">{teamName}</b>
  );

  const left = joined && (team?.rolloutCount ?? 0) > 0 ? (
    <>
      <Heading>
        {teamName} has {team?.rolloutCount} {team?.rolloutCount === 1 ? 'rollout' : 'rollouts'}.
      </Heading>
      <Lede>
        Add what you&apos;re working on in {teamPicker}, or open one of the team&apos;s rollouts.
      </Lede>
      <AccountChip place="top" name={account.name} email={account.email} onLogout={account.onLogout} logoutLabel="Log out" />
    </>
  ) : (
    <>
      <Heading>{NEW_PROJECT_HEADING}</Heading>
      <Lede>
        Add it to {teamPicker}, or{' '}
        <button type="button" onClick={onAskInvite} className={textLinkClass}>
          ask someone to invite you
        </button>
        .
      </Lede>
      <AccountChip place="top" name={account.name} email={account.email} onLogout={account.onLogout} logoutLabel="Log out" />
      <FirstProjectStill />
    </>
  );

  const rollouts =
    joined && team && team.rollouts.length ? (
      <div className={`${surfaceClass} mb-2.5 overflow-clip`}>
        {team.rollouts.map((rollout) => (
          <button
            key={rollout.id}
            type="button"
            onClick={() => onOpenRollout(rollout.id)}
            className="flex min-h-16 w-full items-center gap-3 border-b border-stroke-control px-3.5 py-3 text-left last:border-b-0 hover:bg-bg-hover"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">{rollout.title}</span>
              <span className="block truncate text-[13px] text-content-secondary">
                {[
                  rollout.artistName,
                  MUSIC_KIND_LABELS[(rollout.releaseType as keyof typeof MUSIC_KIND_LABELS) || 'single'] ?? rollout.releaseType,
                  rollout.releaseDate ? `out ${formatDay(rollout.releaseDate)}` : 'no date yet',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
            {icons.chevron}
          </button>
        ))}
      </div>
    ) : null;

  const right = (
    <>
      {rollouts}
      <div className={`${surfaceClass} overflow-clip`}>
        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="flex min-h-16 w-full items-center gap-3 px-3.5 py-3 text-left hover:bg-bg-hover"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand text-content-inverse">{icons.plus}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">{CARD_COPY.project.title}</span>
            <span className="block text-[13px] text-content-secondary">{CARD_COPY.project.line}</span>
          </span>
          {icons.chevron}
        </button>
      </div>
      {/* The artist import saves into your own team, so it shows there only. */}
      {isOwnTeam ? (
        <div className="mt-2.5">
          <ActionCard
            tile={icons.disc}
            title={CARD_COPY.bringIn.title}
            line={imported ? <span className="text-brand">{imported}</span> : CARD_COPY.bringIn.line}
            onClick={() => {
              captureAnalyticsEvent({ name: 'onboarding_import_opened', properties: {} });
              setSheet('import');
            }}
          />
        </div>
      ) : null}
      {team && (team.role === 'owner' || team.role === 'admin') ? (
        <div className="mt-2.5">
          <ActionCard
            tile={icons.people}
            title={CARD_COPY.invite.title}
            line={invited ? <span className="text-brand">Invite sent to {invited}</span> : CARD_COPY.invite.line}
            onClick={() => {
              captureAnalyticsEvent({ name: 'onboarding_invite_opened', properties: {} });
              setSheet('invite');
            }}
          />
        </div>
      ) : null}
      <p className="mt-5 text-center text-sm">
        <button type="button" onClick={onSkip} className={`${textLinkClass} text-content-secondary`}>
          {joined ? 'Go to Home' : 'Skip for now'}
        </button>
      </p>
      <AccountChip place="bottom" name={account.name} email={account.email} onLogout={account.onLogout} logoutLabel="Log out" />
    </>
  );

  const openImport = () => {
    captureAnalyticsEvent({ name: 'onboarding_import_opened', properties: {} });
    setSheet('import');
  };
  const openInvite = () => {
    captureAnalyticsEvent({ name: 'onboarding_invite_opened', properties: {} });
    setSheet('invite');
  };
  const canInvite = Boolean(team && (team.role === 'owner' || team.role === 'admin'));

  // One question per screen (#1512). The rest of this screen (the team's work
  // for someone who joined, the cards) shows only while the steps are closed.
  const steps = (
    <ProjectSteps
      form={form}
      onChange={setForm}
      today={today}
      myName={account.name}
      artistSuggestions={suggestions}
      teamLine={
        showingTeamWork ? (
          <>Add it to {teamPicker}.</>
        ) : (
          <>
            Add it to {teamPicker}, or{' '}
            <button type="button" onClick={onAskInvite} className={textLinkClass}>
              ask someone to invite you
            </button>
            .
          </>
        )
      }
      firstScreenExtras={
        <div className="mt-5 grid gap-2 text-center text-sm">
          {imported ? <p role="status" className="text-brand">{imported}</p> : null}
          {invited ? <p role="status" className="text-brand">Invite sent to {invited}</p> : null}
          <p className="flex flex-wrap justify-center gap-x-5 gap-y-2">
            {isOwnTeam ? (
              <button type="button" onClick={openImport} className={`${textLinkClass} text-content-secondary`}>
                Bring in released music
              </button>
            ) : null}
            {canInvite ? (
              <button type="button" onClick={openInvite} className={`${textLinkClass} text-content-secondary`}>
                Invite your team
              </button>
            ) : null}
            <button type="button" onClick={onSkip} className={`${textLinkClass} text-content-secondary`}>
              {joined ? 'Go to Home' : 'Skip for now'}
            </button>
          </p>
        </div>
      }
      footer={<AccountChip place="end" name={account.name} email={account.email} onLogout={account.onLogout} logoutLabel="Log out" />}
      submit={submit}
      onSubmit={(next) => {
        if (!busy) onSubmit(next);
      }}
      onExit={showingTeamWork ? () => setFormOpen(false) : undefined}
    />
  );

  return (
    <>
      {formOpen ? steps : <Split left={left} right={right} />}
      <Sheet open={sheet === 'import'} onClose={() => setSheet(null)} labelledBy="import-sheet-title">
        <h2 id="import-sheet-title" className="pr-9 font-display text-2xl font-normal">
          Bring in released music
        </h2>
        <p className="mt-2 text-[15px] text-content-secondary">Type an artist&apos;s name. We pull in their releases.</p>
        <ImportSheetBody
          getToken={getToken}
          onClose={() => setSheet(null)}
          onImported={(summary) => {
            setImported(summary);
            onTeamChanged();
          }}
        />
      </Sheet>
      <Sheet open={sheet === 'invite'} onClose={() => setSheet(null)} labelledBy="invite-sheet-title">
        <InviteSheetBody
          getToken={getToken}
          onSent={(email) => {
            setInvited(email);
            setSheet(null);
          }}
        />
      </Sheet>
    </>
  );
}

// ── Bring in released music ──────────────────────────────────────────────────

function ImportSheetBody({
  getToken,
  onClose,
  onImported,
}: {
  getToken: () => Promise<string>;
  onClose: () => void;
  onImported: (summary: string) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // The import step keeps its picks in localStorage (it ran before the
  // account in the old flow); here the account exists, so they save at once.
  const save = async () => {
    const pending = readPendingImports();
    if (pending.length === 0) {
      onClose();
      return;
    }
    setSaving(true);
    setError('');
    try {
      const token = await getToken();
      const results = await Promise.allSettled(
        pending.map((artist) =>
          fetch('/api/artist-import', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ provider: artist.provider, id: artist.id, name: artist.name }),
          }).then((response) => {
            if (!response.ok) throw new Error('import failed');
          })
        )
      );
      if (results.every((result) => result.status === 'rejected')) {
        setError('Could not bring them in. Try again.');
        setSaving(false);
        return;
      }
      clearPendingImports();
      const names = pending.map((artist) => artist.name);
      onImported(names.length === 1 ? `${names[0]}'s releases added` : `Releases from ${names.length} artists added`);
      onClose();
    } catch {
      setError('Could not bring them in. Try again.');
    }
    setSaving(false);
  };

  return (
    <div className="mt-2">
      <OnboardingArtistImportStep canPlanNext={false} onBack={onClose} onDone={() => void save()} onPlanNext={() => void save()} />
      {saving ? <p className="mt-3 text-center text-sm text-content-secondary">Adding them to your team…</p> : null}
      {error ? (
        <p role="alert" className={errorTextClass}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

// ── Invite your team ─────────────────────────────────────────────────────────

const INVITE_ROLES = [
  { value: 'manager', label: 'Manager' },
  { value: 'team-member', label: 'Team member' },
  { value: 'artist', label: 'Artist' },
  { value: 'viewer', label: 'Viewer' },
] as const;

function InviteSheetBody({ getToken, onSent }: { getToken: () => Promise<string>; onSent: (email: string) => void }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<(typeof INVITE_ROLES)[number]['value']>('team-member');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [linkNote, setLinkNote] = useState('');
  const valid = /\S+@\S+\.\S+/.test(email.trim());

  const send = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    try {
      const token = await getToken();
      const response = await fetch('/api/workspace/members/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ email: email.trim().toLowerCase(), role }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error || 'Could not send the invite.');
      onSent(email.trim().toLowerCase());
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'Could not send the invite.');
    }
    setBusy(false);
  };

  const copyLink = async () => {
    setLinkNote('');
    try {
      const token = await getToken();
      const response = await fetch('/api/workspace/invite-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({}),
      });
      const payload = (await response.json().catch(() => ({}))) as { inviteUrl?: string; error?: string };
      if (!response.ok || !payload.inviteUrl) throw new Error(payload.error || 'Could not make an invite link.');
      await navigator.clipboard.writeText(payload.inviteUrl);
      setLinkNote('Invite link copied.');
    } catch (linkError) {
      setLinkNote(linkError instanceof Error ? linkError.message : 'Could not make an invite link.');
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <h2 id="invite-sheet-title" className="pr-9 font-display text-2xl font-normal">
        Invite your team
      </h2>
      <p className="mt-2 text-[15px] text-content-secondary">They see what&apos;s theirs to do.</p>
      <label className="mt-4 block">
        <span className={labelClass}>Email</span>
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="name@email.com"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={inputClass}
        />
      </label>
      <div role="radiogroup" aria-label="Role" className="mt-4">
        <span className={labelClass}>Role</span>
        <div className="flex flex-wrap gap-2">
          {INVITE_ROLES.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={role === option.value}
              onClick={() => setRole(option.value)}
              className={chipClass(role === option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <p className={hintClass}>They see everything in your team. You can limit them to chosen rollouts later, in Team.</p>
      <button type="submit" disabled={!valid || busy} className={`${primaryButtonClass} mt-[18px]`}>
        {busy ? 'Sending…' : 'Send invite'}
      </button>
      {error ? (
        <p role="alert" className={errorTextClass}>
          {error}
        </p>
      ) : null}
      <p className="mt-3 text-center text-sm">
        <button type="button" onClick={() => void copyLink()} className={textLinkClass}>
          Or copy an invite link
        </button>
      </p>
      {linkNote ? (
        <p role="status" className="mt-1.5 text-center text-[13px] text-content-secondary">
          {linkNote}
        </p>
      ) : null}
    </form>
  );
}
