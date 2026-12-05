'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Check, Copy, Loader2, Pause, Play, Plus, Trash2, Upload, X } from '@/components/icons';
import { artistHref, projectHref } from '@/lib/artist-page';
import { currentShareOrigin } from '@/lib/app-hosts';
import { copyText } from '@/lib/share-file';
import {
  ACCESS_COPY,
  AUDIENCE_LABEL,
  FEEDBACK_ACCESS_LEVELS,
  FEEDBACK_AUDIENCES,
  formatClock,
  type FeedbackAccess,
  type FeedbackAudience,
} from '@/lib/feedback/rules';
import {
  feedbackApi,
  feedbackToken,
  inviteMessage,
  listenUrl,
  type ProjectDetail,
  type ProjectInvite,
  type ProjectTrack,
} from '@/lib/feedback/client';
import { uploadFeedbackCover, uploadFeedbackSong, type UploadStage } from '@/lib/feedback/upload';
import { markSeen } from '@/lib/feedback/seen';
import { FeedbackProjectSkeleton } from '@/components/feedback/FeedbackSkeletons';

const card = 'rounded-2xl border border-stroke-default bg-bg-surface px-4 pb-4 pt-3 lg:px-5';
const ghostButton =
  'motion-focus motion-press inline-flex min-h-10 items-center gap-1.5 rounded-full border border-stroke-strong px-3.5 text-[13px] font-semibold text-content-primary hover:bg-bg-hover disabled:opacity-60';
const field =
  'h-11 w-full rounded-xl border border-stroke-control bg-bg-base px-3.5 text-[16px] text-content-primary placeholder:text-content-tertiary sm:text-sm';

const AUDIENCE_HINT: Record<FeedbackAudience, string> = {
  ar: 'Tags for the song itself',
  dj: 'BPM, key, hook time',
  fan: 'Short, fun, says they are early',
};

const ACCESS_ICON: Record<FeedbackAccess, string> = { team: '🔒', invite: '✉️', link: '🔗' };

function inviteStatus(invite: ProjectInvite): { label: string; tone: 'good' | 'mid' | 'off' } {
  if (invite.revokedAt) return { label: 'Turned off', tone: 'off' };
  if (invite.responded) return { label: 'Left feedback', tone: 'good' };
  if (invite.listened) return { label: 'Listened', tone: 'good' };
  if (invite.firstOpenedAt) return { label: 'Opened', tone: 'mid' };
  return { label: 'Not opened', tone: 'off' };
}

const STAGE_COPY: Record<UploadStage, string> = {
  compressing: 'Making a smaller copy to stream',
  uploading: 'Uploading',
  saving: 'Saving',
};

export default function ProjectPageClient() {
  const params = useParams<{ artistId: string; projectId: string }>();
  const artistId = params.artistId;
  const projectId = params.projectId;
  const router = useRouter();

  const [data, setData] = useState<ProjectDetail | null>(null);
  const [missing, setMissing] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [upload, setUpload] = useState<{ name: string; stage: UploadStage; fraction?: number; trackId?: string } | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [openTrack, setOpenTrack] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const versionRef = useRef<HTMLInputElement | null>(null);
  const coverRef = useRef<HTMLInputElement | null>(null);
  const versionTarget = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const detail = await feedbackApi.detail(projectId);
      setData(detail);
      markSeen(projectId);
    } catch {
      setMissing(true);
    }
  }, [projectId]);

  useEffect(() => {
    setOrigin(currentShareOrigin());
    void load();
  }, [load]);

  const say = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setNotice({ text, tone });
    if (tone === 'ok') window.setTimeout(() => setNotice((n) => (n?.text === text ? null : n)), 2600);
  };

  const run = async (work: () => Promise<unknown>, done?: string) => {
    try {
      await work();
      if (done) say(done);
      await load();
    } catch (err) {
      say(err instanceof Error ? err.message : 'That did not save. Try again.', 'error');
    }
  };

  // A link made from a project's Share button (#1389) goes back to that project.
  const linkedProjectId = data?.project.projectId ?? null;
  const backHref = linkedProjectId ? projectHref(artistId, linkedProjectId) : artistHref(artistId);

  const back = (
    <div className="mb-3 flex items-center gap-2.5">
      <Link
        href={backHref}
        aria-label={linkedProjectId ? `Back to ${data?.project.title || 'the project'}` : data?.project.artistName || 'Artist'}
        className="motion-focus motion-press grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border border-stroke-control text-content-secondary transition-colors hover:bg-bg-hover hover:text-content-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
      </Link>
      <span className="min-w-0 truncate text-[13px] text-content-secondary">
        {linkedProjectId ? data?.project.title || 'Project' : data?.project.artistName || 'Artist'} · Get feedback
      </span>
    </div>
  );

  if (missing) {
    return (
      <div className="mx-auto w-full max-w-xl lg:max-w-[1120px]">
        {back}
        <p className="text-sm text-content-secondary">We could not find that project on your team.</p>
      </div>
    );
  }
  if (!data) return <FeedbackProjectSkeleton />;

  const { project, tracks, invites, canWrite } = data;

  const uploadFiles = async (files: FileList | null, trackId?: string) => {
    if (!files?.length) return;
    const token = await feedbackToken();
    for (const file of Array.from(files)) {
      setUpload({ name: file.name, stage: 'uploading', trackId });
      const result = await uploadFeedbackSong({
        projectId,
        token,
        file,
        trackId,
        onStage: (stage, fraction) => setUpload({ name: file.name, stage, fraction, trackId }),
      });
      if (!result.ok) {
        setUpload(null);
        say(`${file.name}: ${result.error}`, 'error');
        return;
      }
      if (trackId) say(`Version ${result.versionNumber} is on the link now. The old feedback is kept.`);
    }
    setUpload(null);
    await load();
  };

  const togglePlay = async (track: ProjectTrack) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing === track.id) {
      audio.pause();
      setPlaying(null);
      return;
    }
    try {
      audio.src = await feedbackApi.audioUrl(projectId, track.id);
      await audio.play();
      setPlaying(track.id);
    } catch {
      say('That did not play. Try again.', 'error');
    }
  };

  const setCover = async (file: File | undefined) => {
    if (!file) return;
    await run(async () => {
      const path = await uploadFeedbackCover(projectId, await feedbackToken(), file);
      await feedbackApi.update(projectId, { coverPath: path });
    }, 'Cover saved.');
  };

  return (
    <div className="mx-auto w-full max-w-xl pb-12 lg:max-w-[1120px]">
      {back}
      <audio ref={audioRef} onEnded={() => setPlaying(null)} onPause={() => setPlaying(null)} className="hidden" />

      <header className="flex items-center gap-4">
        <button
          type="button"
          disabled={!canWrite}
          onClick={() => coverRef.current?.click()}
          aria-label={project.coverUrl ? 'Change the cover' : 'Add a cover'}
          className="motion-press grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-stroke-control bg-brand/10 font-display text-3xl text-brand"
        >
          {project.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- a short signed link the optimizer must not cache
            <img src={project.coverUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            (project.title[0] || '?').toUpperCase()
          )}
        </button>
        <input ref={coverRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void setCover(e.target.files?.[0])} />
        <div className="min-w-0 flex-1">
          <label htmlFor="project-title" className="sr-only">
            Project name
          </label>
          <input
            id="project-title"
            defaultValue={project.title}
            readOnly={!canWrite}
            maxLength={160}
            onBlur={(event) => {
              const value = event.target.value.trim();
              if (value && value !== project.title) void run(() => feedbackApi.update(projectId, { title: value }), 'Name saved.');
            }}
            className="w-full truncate rounded-lg bg-transparent font-display text-[28px] leading-tight text-content-primary outline-none hover:bg-bg-hover focus:bg-bg-hover"
          />
          <p className="px-0.5 text-[13px] text-content-secondary">
            {ACCESS_ICON[project.access]} {ACCESS_COPY[project.access].title} · {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
          </p>
        </div>
      </header>

      {notice ? (
        <p role={notice.tone === 'error' ? 'alert' : 'status'} className={`mt-3 text-[13px] ${notice.tone === 'error' ? 'text-status-error' : 'text-content-secondary'}`}>
          {notice.text}
        </p>
      ) : null}

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Tracks */}
        <section aria-labelledby="tracks-title" className={card}>
          <div className="flex items-center justify-between gap-3">
            <h2 id="tracks-title" className="font-display text-lg text-content-primary">
              Tracks
            </h2>
            {canWrite ? (
              <button type="button" onClick={() => fileRef.current?.click()} disabled={Boolean(upload)} className={ghostButton}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add songs
              </button>
            ) : null}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,audio/x-wav,audio/flac,.mp3,.m4a,.wav,.flac"
            multiple
            className="hidden"
            onChange={(event) => {
              void uploadFiles(event.target.files);
              event.target.value = '';
            }}
          />
          <input
            ref={versionRef}
            type="file"
            accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,audio/x-wav,audio/flac,.mp3,.m4a,.wav,.flac"
            className="hidden"
            onChange={(event) => {
              void uploadFiles(event.target.files, versionTarget.current ?? undefined);
              event.target.value = '';
            }}
          />

          {upload ? (
            <div role="status" className="mt-3 flex items-center gap-3 rounded-xl bg-bg-base px-3 py-2.5 text-[13px] text-content-secondary">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">
                {STAGE_COPY[upload.stage]}
                {upload.stage === 'compressing' && upload.fraction !== undefined ? ` ${Math.round(upload.fraction * 100)}%` : ''}: {upload.name}
              </span>
            </div>
          ) : null}

          {tracks.length === 0 && !upload ? (
            <button
              type="button"
              disabled={!canWrite}
              onClick={() => fileRef.current?.click()}
              className="motion-press mt-3 flex w-full flex-col items-center gap-1.5 rounded-2xl border border-dashed border-stroke-control px-4 py-8 text-center hover:bg-bg-hover"
            >
              <Upload className="h-5 w-5 text-brand" aria-hidden="true" />
              <span className="text-[15px] font-semibold text-content-primary">Add the first song</span>
              <span className="text-[12px] text-content-secondary">MP3, M4A, WAV or FLAC. A WAV is made smaller to stream. The master stays with you.</span>
            </button>
          ) : null}

          <ol className="mt-2 divide-y divide-stroke-subtle">
            {tracks.map((track, i) => (
              <li key={track.id} className="py-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void togglePlay(track)}
                    aria-label={playing === track.id ? `Pause ${track.title}` : `Play ${track.title}`}
                    className="motion-press grid h-10 w-10 shrink-0 place-items-center rounded-full bg-bg-base text-content-primary hover:bg-bg-hover"
                  >
                    {playing === track.id ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-content-primary">
                      <span className="mr-1.5 font-mono text-[12px] font-normal text-content-tertiary">{i + 1}</span>
                      {track.title}
                    </p>
                    <p className="truncate text-[12px] text-content-secondary">
                      {track.version ? `Version ${track.version.number}` : 'No file'}
                      {track.version?.durationSeconds ? ` · ${formatClock(track.version.durationSeconds)}` : ''}
                      {` · ${track.listened} listened`}
                      {track.answered ? ` · ${track.wouldReplay} of ${track.answered} would play again` : ''}
                    </p>
                  </div>
                  <Link
                    href={`/dashboard/${artistId}/feedback/${projectId}/${track.id}`}
                    className="motion-focus motion-press inline-flex min-h-10 shrink-0 items-center rounded-full bg-brand px-3.5 text-[13px] font-semibold text-content-inverse hover:bg-brand-hover"
                  >
                    Feedback
                  </Link>
                  {canWrite ? (
                    <button
                      type="button"
                      aria-expanded={openTrack === track.id}
                      aria-label={`More for ${track.title}`}
                      onClick={() => setOpenTrack(openTrack === track.id ? null : track.id)}
                      className="motion-press grid h-10 w-10 shrink-0 place-items-center rounded-full text-content-secondary hover:bg-bg-hover"
                    >
                      {openTrack === track.id ? <X className="h-4 w-4" aria-hidden="true" /> : <span aria-hidden="true">⋯</span>}
                    </button>
                  ) : null}
                </div>
                {openTrack === track.id ? (
                  <TrackDetails
                    track={track}
                    onSave={(body, done) => run(() => feedbackApi.updateTrack(projectId, track.id, body), done)}
                    onNewVersion={() => {
                      versionTarget.current = track.id;
                      versionRef.current?.click();
                    }}
                    onRemove={() => {
                      if (window.confirm(`Remove ${track.title}? Its links stop playing it.`)) {
                        void run(() => feedbackApi.removeTrack(projectId, track.id), 'Track removed.');
                      }
                    }}
                  />
                ) : null}
              </li>
            ))}
          </ol>
        </section>

        {/* Who can listen, and sending */}
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-labelledby="access-title" className={card}>
            <h2 id="access-title" className="font-display text-lg text-content-primary">
              Who can listen
            </h2>
            <fieldset className="mt-2 space-y-1.5" disabled={!canWrite}>
              <legend className="sr-only">Who can listen to {project.title}</legend>
              {FEEDBACK_ACCESS_LEVELS.map((level) => (
                <label
                  key={level}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 ${
                    project.access === level ? 'border-brand bg-brand/5' : 'border-stroke-default hover:bg-bg-hover'
                  }`}
                >
                  <input
                    type="radio"
                    name="access"
                    value={level}
                    checked={project.access === level}
                    onChange={() => void run(() => feedbackApi.update(projectId, { access: level }), 'Saved.')}
                    className="mt-1 accent-[rgb(var(--color-brand))]"
                  />
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold text-content-primary">
                      <span aria-hidden="true">{ACCESS_ICON[level]} </span>
                      {ACCESS_COPY[level].title}
                    </span>
                    <span className="block text-[12px] text-content-secondary">{ACCESS_COPY[level].line}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          </section>

          {canWrite ? (
            <SendCard
              projectId={projectId}
              origin={origin}
              artistName={project.artistName}
              title={project.title}
              disabled={tracks.length === 0}
              onSent={load}
              onError={(text) => say(text, 'error')}
            />
          ) : null}

          {project.access === 'link' && project.groupToken ? (
            <section aria-labelledby="group-title" className={card}>
              <h2 id="group-title" className="font-display text-lg text-content-primary">
                Link for a group chat
              </h2>
              <p className="mt-1 text-[12px] text-content-secondary">
                Anyone with it can listen. Their feedback comes in without names. {project.groupListeners} listened so far.
              </p>
              <AudienceChips
                name="group-audience"
                value={project.groupAudience}
                disabled={!canWrite}
                onChange={(audience) => void run(() => feedbackApi.update(projectId, { groupAudience: audience }), 'Saved.')}
              />
              <CopyRow url={listenUrl(origin, project.groupToken)} />
              {canWrite ? (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Make a new link? The old one stops working.')) {
                      void run(() => feedbackApi.newGroupLink(projectId), 'New link made. The old one is off.');
                    }
                  }}
                  className="mt-2 text-[12px] text-content-secondary underline underline-offset-2"
                >
                  Make a new link
                </button>
              ) : null}
            </section>
          ) : null}

          <section aria-labelledby="who-title" className={card}>
            <h2 id="who-title" className="font-display text-lg text-content-primary">
              Who has it
            </h2>
            {invites.length === 0 ? (
              <p className="mt-1 text-[13px] text-content-tertiary">Nobody yet. Send it to someone above.</p>
            ) : (
              <ul className="mt-1 divide-y divide-stroke-subtle">
                {invites.map((invite) => {
                  const status = inviteStatus(invite);
                  return (
                    <li key={invite.id} className="flex min-h-12 items-center gap-2 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold text-content-primary">{invite.name}</span>
                        <span className="block text-[12px] text-content-secondary">{AUDIENCE_LABEL[invite.audience]}</span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          status.tone === 'good'
                            ? 'bg-brand/10 text-brand'
                            : status.tone === 'mid'
                              ? 'bg-status-warning/15 text-content-primary'
                              : 'bg-bg-base text-content-secondary'
                        }`}
                      >
                        {status.label}
                      </span>
                      {canWrite && !invite.revokedAt ? (
                        <>
                          <button
                            type="button"
                            aria-label={`Copy ${invite.name}'s link`}
                            onClick={async () => {
                              const ok = await copyText(
                                inviteMessage({ name: invite.name, artistName: project.artistName, title: project.title, url: listenUrl(origin, invite.token) })
                              );
                              say(ok ? 'Copied. Paste it into WhatsApp.' : 'Could not copy.', ok ? 'ok' : 'error');
                            }}
                            className="motion-press grid h-9 w-9 place-items-center rounded-full text-content-secondary hover:bg-bg-hover"
                          >
                            <Copy className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Turn off ${invite.name}'s link`}
                            onClick={() => {
                              if (window.confirm(`Turn off ${invite.name}'s link? It stops playing. Their feedback stays.`)) {
                                void run(() => feedbackApi.revoke(projectId, invite.id), 'Link turned off.');
                              }
                            }}
                            className="motion-press grid h-9 w-9 place-items-center rounded-full text-content-secondary hover:bg-bg-hover"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {canWrite ? (
            <button
              type="button"
              onClick={() => {
                // A project's link (#1389): this stops the sharing, the project stays.
                const question = linkedProjectId
                  ? `Stop sharing ${project.title}? Every link stops working. The project stays.`
                  : `Delete ${project.title}? Every link stops working.`;
                if (window.confirm(question)) {
                  void run(async () => {
                    await feedbackApi.remove(projectId);
                    router.push(backHref);
                  });
                }
              }}
              className="motion-press inline-flex items-center gap-1.5 self-start px-1 text-[13px] text-status-error hover:underline"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {linkedProjectId ? 'Stop sharing' : 'Delete project'}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function AudienceChips(props: { name: string; value: FeedbackAudience; disabled?: boolean; onChange: (a: FeedbackAudience) => void }) {
  return (
    <fieldset className="mt-3" disabled={props.disabled}>
      <legend className="text-[12px] font-semibold text-content-secondary">Who is it for?</legend>
      <div className="mt-1.5 grid grid-cols-3 gap-1.5">
        {FEEDBACK_AUDIENCES.map((audience) => (
          <label
            key={audience}
            className={`flex cursor-pointer flex-col rounded-xl border px-2.5 py-2 text-center ${
              props.value === audience ? 'border-brand bg-brand/5' : 'border-stroke-default hover:bg-bg-hover'
            }`}
          >
            <input
              type="radio"
              name={props.name}
              value={audience}
              checked={props.value === audience}
              onChange={() => props.onChange(audience)}
              className="sr-only"
            />
            <span className="flex items-center justify-center gap-1 text-[13px] font-semibold text-content-primary">
              {props.value === audience ? <Check className="h-3.5 w-3.5 text-brand" aria-hidden="true" /> : null}
              {AUDIENCE_LABEL[audience]}
            </span>
            <span className="text-[11px] leading-tight text-content-tertiary">{AUDIENCE_HINT[audience]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function CopyRow({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3 flex items-center gap-2 rounded-xl border border-stroke-control bg-bg-base py-1 pl-3 pr-1">
      <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-content-secondary">{url}</span>
      <button
        type="button"
        onClick={async () => {
          setCopied(await copyText(url));
          window.setTimeout(() => setCopied(false), 2000);
        }}
        className="motion-press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-brand px-3 text-[13px] font-semibold text-content-inverse"
      >
        {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

function SendCard(props: {
  projectId: string;
  origin: string;
  artistName: string;
  title: string;
  disabled: boolean;
  onSent: () => Promise<void>;
  onError: (text: string) => void;
}) {
  const [name, setName] = useState('');
  const [audience, setAudience] = useState<FeedbackAudience>('ar');
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ name: string; url: string } | null>(null);

  const make = async () => {
    if (!name.trim()) {
      props.onError('Add their name first.');
      return;
    }
    setBusy(true);
    try {
      const invite = await feedbackApi.invite(props.projectId, { name: name.trim(), audience });
      setMade({ name: invite.name, url: listenUrl(props.origin, invite.token) });
      setName('');
      await props.onSent();
    } catch (err) {
      props.onError(err instanceof Error ? err.message : 'Could not make the link.');
    } finally {
      setBusy(false);
    }
  };

  const message = made ? inviteMessage({ name: made.name, artistName: props.artistName, title: props.title, url: made.url }) : '';

  return (
    <section aria-labelledby="send-title" className="rounded-2xl border border-stroke-default bg-bg-surface px-4 pb-4 pt-3 lg:px-5">
      <h2 id="send-title" className="font-display text-lg text-content-primary">
        Send to someone
      </h2>
      <p className="mt-1 text-[12px] text-content-secondary">They get their own link, so you see if they listened. No account needed.</p>
      {props.disabled ? (
        <p className="mt-3 text-[13px] text-content-tertiary">Add a song first.</p>
      ) : (
        <form
          className="mt-3"
          onSubmit={(event) => {
            event.preventDefault();
            void make();
          }}
        >
          <label htmlFor="send-name" className="text-[12px] font-semibold text-content-secondary">
            Their name
          </label>
          <input
            id="send-name"
            value={name}
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
            placeholder="Tunde"
            className={`mt-1 ${field}`}
          />
          <AudienceChips name="send-audience" value={audience} onChange={setAudience} />
          <button
            type="submit"
            disabled={busy}
            className="motion-press mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand text-[14px] font-semibold text-content-inverse disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Make their link
          </button>
        </form>
      )}
      {made ? (
        <div className="mt-3 rounded-xl bg-brand/5 p-3">
          <p className="text-[13px] font-semibold text-content-primary">{made.name}&rsquo;s link is ready</p>
          <p className="mt-1 text-[12px] text-content-secondary">{message}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                const ok = await copyText(message);
                if (!ok) props.onError('Could not copy.');
              }}
              className="motion-press inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-3.5 text-[13px] font-semibold text-content-inverse"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy for WhatsApp
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noreferrer"
              className="motion-press inline-flex h-10 items-center rounded-full border border-stroke-strong px-3.5 text-[13px] font-semibold text-content-primary hover:bg-bg-hover"
            >
              Open WhatsApp
            </a>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function TrackDetails(props: {
  track: ProjectTrack;
  onSave: (body: Partial<{ title: string; bpm: number | null; musicKey: string | null; hook: string | null }>, done?: string) => Promise<void>;
  onNewVersion: () => void;
  onRemove: () => void;
}) {
  const { track } = props;
  const saveOnBlur = (key: 'title' | 'bpm' | 'musicKey' | 'hook', original: string) => (event: React.FocusEvent<HTMLInputElement>) => {
    const value = event.target.value.trim();
    if (value === original) return;
    if (key === 'title') {
      if (value) void props.onSave({ title: value }, 'Saved.');
      return;
    }
    if (key === 'bpm') void props.onSave({ bpm: value ? Number(value) : null }, 'Saved.');
    if (key === 'musicKey') void props.onSave({ musicKey: value || null }, 'Saved.');
    if (key === 'hook') void props.onSave({ hook: value || null }, 'Saved.');
  };
  return (
    <div className="mt-2 rounded-xl bg-bg-base p-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <label className="col-span-2 text-[12px] font-semibold text-content-secondary">
          Name
          <input defaultValue={track.title} maxLength={160} onBlur={saveOnBlur('title', track.title)} className={`mt-1 ${field}`} />
        </label>
        <label className="text-[12px] font-semibold text-content-secondary">
          BPM
          <input
            defaultValue={track.bpm ?? ''}
            inputMode="numeric"
            onBlur={saveOnBlur('bpm', track.bpm ? String(track.bpm) : '')}
            placeholder="102"
            className={`mt-1 ${field}`}
          />
        </label>
        <label className="text-[12px] font-semibold text-content-secondary">
          Key
          <input defaultValue={track.musicKey ?? ''} maxLength={16} onBlur={saveOnBlur('musicKey', track.musicKey ?? '')} placeholder="A min" className={`mt-1 ${field}`} />
        </label>
        <label className="col-span-2 text-[12px] font-semibold text-content-secondary sm:col-span-1">
          Hook at
          <input
            defaultValue={track.hookSeconds !== null ? formatClock(track.hookSeconds) : ''}
            onBlur={saveOnBlur('hook', track.hookSeconds !== null ? formatClock(track.hookSeconds) : '')}
            placeholder="0:48"
            className={`mt-1 ${field}`}
          />
        </label>
      </div>
      <p className="mt-1.5 text-[11px] text-content-tertiary">BPM, key and the hook show on a DJ&rsquo;s screen.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={props.onNewVersion} className={ghostButton}>
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          New version
        </button>
        <button type="button" onClick={props.onRemove} className="motion-press inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[13px] text-status-error hover:bg-bg-hover">
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Remove
        </button>
      </div>
      {track.versionCount > 1 ? (
        <p className="mt-2 text-[12px] text-content-secondary">
          {track.versionCount} versions. The link plays the newest; feedback on older ones is kept.
        </p>
      ) : null}
    </div>
  );
}
