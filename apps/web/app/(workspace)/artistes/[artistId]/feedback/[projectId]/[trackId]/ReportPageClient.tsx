'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Loader2, Pause, Play, Sparkles } from '@/components/icons';
import { CHIP_LABEL, REACTION_COPY, formatClock, type FeedbackReactionKind } from '@/lib/feedback/rules';
import { feedbackApi, type SaidEntry, type TrackFeedback } from '@/lib/feedback/client';
import { FeedbackReportSkeleton } from '@/components/feedback/FeedbackSkeletons';

const card = 'rounded-2xl border border-stroke-default bg-bg-surface px-4 pb-4 pt-3 lg:px-5';

/**
 * The feedback on one song (#1460): the AI's short read on top, then the line
 * of how many were still listening at each moment with the taps on it, the
 * one question, the tags and what people said.
 */
export default function ReportPageClient() {
  const params = useParams<{ artistId: string; projectId: string; trackId: string }>();
  const { artistId, projectId, trackId } = params;
  const [data, setData] = useState<TrackFeedback | null>(null);
  const [missing, setMissing] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const asked = useRef(false);

  const summarize = useCallback(async () => {
    setSummarizing(true);
    setSummaryError(null);
    try {
      setSummary(await feedbackApi.summarize(projectId, trackId));
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : 'Chappi could not read it right now.');
    } finally {
      setSummarizing(false);
    }
  }, [projectId, trackId]);

  useEffect(() => {
    let live = true;
    feedbackApi
      .feedback(projectId, trackId)
      .then((result) => {
        if (!live) return;
        setData(result);
        setSummary(result.summary);
        const hasAnything = result.said.length > 0 || Object.values(result.report.reactionTotals).some((n) => n > 0);
        if ((result.summaryStale || !result.summary) && hasAnything && !asked.current) {
          asked.current = true;
          void summarize();
        }
      })
      .catch(() => live && setMissing(true));
    return () => {
      live = false;
    };
  }, [projectId, trackId, summarize]);

  const back = (
    <div className="mb-3 flex items-center gap-2.5">
      <Link
        href={`/artistes/${artistId}/feedback/${projectId}`}
        aria-label={data?.project.title || 'Project'}
        className="motion-focus motion-press grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border border-stroke-control text-content-secondary transition-colors hover:bg-bg-hover hover:text-content-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
      </Link>
      <span className="min-w-0 truncate text-[13px] text-content-secondary">
        {data ? `${data.project.artistName} · ${data.project.title}` : 'Project'}
      </span>
    </div>
  );

  if (missing) {
    return (
      <div className="mx-auto w-full max-w-xl lg:max-w-[1120px]">
        {back}
        <p className="text-sm text-content-secondary">We could not find that song on your team.</p>
      </div>
    );
  }
  if (!data) return <FeedbackReportSkeleton />;

  const { report, track, said, versions } = data;
  const nothingYet = report.listened === 0 && said.length === 0;

  return (
    <div className="mx-auto w-full max-w-xl pb-12 lg:max-w-[1120px]">
      {back}
      <h1 className="font-display text-[30px] leading-tight text-content-primary">{track.title}</h1>
      <p className="text-[13px] text-content-secondary">Feedback</p>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          {!nothingYet ? (
            <section aria-label="Summary by Chappi" className="rounded-2xl border border-brand/30 bg-brand/5 px-4 py-3">
              <p className="flex items-center gap-1.5 text-[12px] font-semibold text-brand">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Chappi
              </p>
              {summarizing ? (
                <p className="mt-1 flex items-center gap-2 text-[14px] text-content-secondary">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Reading what people said
                </p>
              ) : summary ? (
                <p className="mt-1 text-[15px] leading-relaxed text-content-primary">{summary}</p>
              ) : (
                <p className="mt-1 text-[14px] text-content-secondary">
                  {summaryError ?? 'No read yet.'}{' '}
                  <button type="button" onClick={() => void summarize()} className="underline underline-offset-2">
                    Try again
                  </button>
                </p>
              )}
            </section>
          ) : (
            <section className={card}>
              <p className="text-[15px] font-semibold text-content-primary">No feedback yet</p>
              <p className="mt-1 text-[13px] text-content-secondary">
                Send the link to a few people. Their taps, answers and voice notes show here as they come in.
              </p>
            </section>
          )}

          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat value={report.listened} label="listened" />
            <Stat value={report.finished} label="finished" />
            <Stat value={report.answered ? `${report.wouldReplay} of ${report.answered}` : '0'} label="would play it again" />
            <Stat value={report.playedTwice} label="played it twice or more" />
          </dl>

          <section aria-labelledby="line-title" className={card}>
            <h2 id="line-title" className="font-display text-lg text-content-primary">
              Where people stayed
            </h2>
            <RetentionLine report={report} duration={track.durationSeconds} hook={track.hookSeconds} />
          </section>

          <section aria-labelledby="said-title" className={card}>
            <h2 id="said-title" className="font-display text-lg text-content-primary">
              What people said
            </h2>
            {said.length === 0 ? (
              <p className="mt-1 text-[13px] text-content-tertiary">Nothing written or recorded yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-stroke-subtle">
                {said.map((entry) => (
                  <SaidRow key={entry.id} entry={entry} projectId={projectId} />
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <section aria-labelledby="chips-title" className={card}>
            <h2 id="chips-title" className="font-display text-lg text-content-primary">
              What stood out
            </h2>
            {report.chips.length === 0 ? (
              <p className="mt-1 text-[13px] text-content-tertiary">No tags yet.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {report.chips.map((chip) => {
                  const max = report.chips[0]?.count || 1;
                  return (
                    <li key={chip.id}>
                      <div className="flex items-baseline justify-between text-[13px]">
                        <span className="text-content-primary">{CHIP_LABEL[chip.id] ?? chip.id}</span>
                        <span className="font-mono text-content-secondary">{chip.count}</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-stroke-strong">
                        <div className="h-1.5 rounded-full bg-brand" style={{ width: `${(chip.count / max) * 100}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="taps-title" className={card}>
            <h2 id="taps-title" className="font-display text-lg text-content-primary">
              Taps
            </h2>
            <ul className="mt-2 space-y-1.5 text-[14px]">
              {(['fire', 'lost', 'again'] as FeedbackReactionKind[]).map((kind) => (
                <li key={kind} className="flex items-center justify-between">
                  <span className="text-content-primary">
                    <span aria-hidden="true">{REACTION_COPY[kind].emoji} </span>
                    {REACTION_COPY[kind].label}
                  </span>
                  <span className="font-mono text-content-secondary">{report.reactionTotals[kind]}</span>
                </li>
              ))}
            </ul>
            {report.peakSeconds !== null ? (
              <p className="mt-2 text-[12px] text-content-secondary">Most 🔥 at {formatClock(report.peakSeconds)}.</p>
            ) : null}
            {report.dropOffSeconds !== null ? (
              <p className="text-[12px] text-content-secondary">Most who left early left around {formatClock(report.dropOffSeconds)}.</p>
            ) : null}
          </section>

          <section aria-labelledby="versions-title" className={card}>
            <h2 id="versions-title" className="font-display text-lg text-content-primary">
              Versions
            </h2>
            <ul className="mt-2 space-y-1.5">
              {versions.map((version, i) => (
                <li key={version.id} className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="min-w-0 truncate text-content-primary">
                    Version {version.number}
                    <span className="text-content-tertiary"> · {new Date(version.createdAt).toLocaleDateString()}</span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      i === 0 ? 'bg-brand/10 text-brand' : 'bg-bg-base text-content-secondary'
                    }`}
                  >
                    {i === 0 ? 'On the link' : 'Older'}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-2xl border border-stroke-default bg-bg-surface px-3 py-2.5">
      <dd className="font-display text-[22px] leading-tight text-content-primary">{value}</dd>
      <dt className="text-[12px] text-content-secondary">{label}</dt>
    </div>
  );
}

/** How many were still listening at each moment, with the taps pinned on it. */
function RetentionLine({ report, duration, hook }: { report: TrackFeedback['report']; duration: number | null; hook: number | null }) {
  const points = report.retention;
  if (!duration || points.length < 2 || report.listened === 0) {
    return <p className="mt-1 text-[13px] text-content-tertiary">The line shows once people start listening.</p>;
  }
  const W = 600;
  const H = 140;
  const x = (i: number) => (i / (points.length - 1)) * W;
  const y = (v: number) => H - 8 - v * (H - 24);
  const line = points.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${W},${H} L0,${H} Z`;
  const pins: Array<{ left: number; emoji: string }> = [];
  report.reactionsByStep.forEach((step, i) => {
    (['fire', 'lost', 'again'] as FeedbackReactionKind[]).forEach((kind) => {
      if (step[kind] > 0) pins.push({ left: (i / (points.length - 1)) * 100, emoji: REACTION_COPY[kind].emoji });
    });
  });
  const described = `${report.listened} listened. ${Math.round((points[points.length - 1] ?? 0) * 100)} percent were still listening at the end.`;
  return (
    <figure className="mt-3">
      <div className="relative">
        <div className="relative h-5" aria-hidden="true">
          {pins.slice(0, 60).map((pin, i) => (
            <span key={i} className="absolute -translate-x-1/2 text-[12px]" style={{ left: `${pin.left}%` }}>
              {pin.emoji}
            </span>
          ))}
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-36 w-full" role="img" aria-label={described}>
          <path d={area} className="fill-brand/10" />
          <path d={line} fill="none" className="stroke-brand" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
          {hook !== null && hook <= duration ? (
            <line x1={(hook / duration) * W} x2={(hook / duration) * W} y1={0} y2={H} className="stroke-content-tertiary" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          ) : null}
        </svg>
      </div>
      <figcaption className="mt-1 flex justify-between font-mono text-[11px] text-content-tertiary">
        <span>0:00</span>
        {hook !== null ? <span>hook {formatClock(hook)}</span> : null}
        <span>{formatClock(duration)}</span>
      </figcaption>
    </figure>
  );
}

function SaidRow({ entry, projectId }: { entry: SaidEntry; projectId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const answer =
    entry.wouldReplay === null ? null : entry.audience === 'DJ' ? (entry.wouldReplay ? 'would play it in a set' : 'not yet for a set') : entry.wouldReplay ? 'would play again' : 'would not play again';

  const toggle = async () => {
    try {
      const src = url ?? (await feedbackApi.voiceUrl(projectId, entry.id));
      setUrl(src);
      const el = audio.current;
      if (!el) return;
      if (el.src !== src) el.src = src;
      if (playing) el.pause();
      else await el.play();
    } catch {
      // A failed voice link: the transcript is still there to read.
    }
  };

  return (
    <li className="py-3">
      <p className="text-[13px] text-content-secondary">
        <span className="font-semibold text-content-primary">{entry.named ? entry.who : `${entry.audience}, anonymous`}</span>
        {entry.named ? ` · ${entry.audience}` : ''}
        {answer ? ` · ${answer}` : ''}
        {entry.versionNumber ? ` · version ${entry.versionNumber}` : ''}
      </p>
      {entry.chips.length ? <p className="mt-1 text-[12px] text-content-secondary">{entry.chips.join(', ')}</p> : null}
      {entry.voice ? (
        <div className="mt-2 rounded-xl bg-bg-base p-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void toggle()}
              aria-label={playing ? 'Pause voice note' : 'Play voice note'}
              className="motion-press grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand text-content-inverse"
            >
              {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />}
            </button>
            <span className="text-[12px] text-content-secondary">
              Voice note {entry.voice.seconds ? `(${formatClock(entry.voice.seconds)})` : ''}
              {entry.voice.atSeconds !== null ? ` at ${formatClock(entry.voice.atSeconds)} in the song` : ''}
            </span>
            <audio ref={audio} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} className="hidden" />
          </div>
          {entry.voice.transcript ? (
            <p className="mt-2 text-[14px] leading-relaxed text-content-primary">
              &ldquo;{entry.voice.transcript}&rdquo;
              <span className="mt-0.5 block text-[11px] text-content-tertiary">Written out by Chappi from the voice note</span>
            </p>
          ) : null}
        </div>
      ) : null}
      {entry.comment ? <p className="mt-2 text-[14px] leading-relaxed text-content-primary">{entry.comment}</p> : null}
    </li>
  );
}
