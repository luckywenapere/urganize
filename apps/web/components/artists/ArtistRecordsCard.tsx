'use client';

import { useCallback, useEffect, useState } from 'react';
import { recallLast, rememberLast } from '@/lib/last-seen';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight } from '@/components/icons';
import { CoverTile } from '@/components/records/RecordParts';
import { captureAnalyticsEvent } from '@/lib/analytics/client';
import { projectHref } from '@/lib/artist-page';
import { DEFAULT_RECORD_TITLE, sessionWhen, type RecordSummary } from '@/lib/next-records';
import { fetchArtistRecords, startRecord } from '@/lib/next-records-client';
import { projectRowLine, projectTypeLabel } from '@/lib/projects/rows';
import { songRowLine } from '@/lib/projects/song-video';

// "In the making" on the artist page (2026-10-27, mock screen 2): the records
// still being made. v2 (next-record-v2 mock): each record is a small cover in
// its colour, with one bar per song, lit when it is done. Since the page
// redesign (#866) the records feed the header and Up next too, so loading and
// starting live in a hook and this file draws only the rows.

export function useArtistRecords(artistId: string) {
  const router = useRouter();
  // The last copy seen in this page life paints at once (Nov 2, 2026).
  const [records, setRecords] = useState<RecordSummary[] | null>(() => recallLast<RecordSummary[]>('records', artistId));
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    void fetchArtistRecords(artistId).then((list) => {
      if (!live) return;
      if (list) rememberLast('records', artistId, list);
      setRecords(list ?? []);
    });
    return () => {
      live = false;
    };
  }, [artistId]);

  /** Starts an untitled record and opens it, one tap from the first song. */
  const start = useCallback(async () => {
    setStarting(true);
    setError('');
    const result = await startRecord(artistId);
    if (!result.ok) {
      setStarting(false);
      setError(result.error);
      return;
    }
    captureAnalyticsEvent({ name: 'record_started', properties: { artist_id: artistId, source: 'artist_page' } });
    router.push(projectHref(artistId, result.record.id));
  }, [artistId, router]);

  return { records, starting, error, start };
}

export const isUntitledRecord = (title: string): boolean => title.trim() === DEFAULT_RECORD_TITLE;

/** The artist page's rows (#1618, mock docs/mocks/song-first screen 1): a song
 *  is the one thing, so each row is a cover, a name and ONE line saying what is
 *  next (lib/projects/song-video.ts). An idea is a song at its Idea stage. A
 *  music video sits inside its song, so it has no row of its own while that
 *  song is listed; a show keeps its own row and line. */
export function RecordRows({ artistId, records, today }: { artistId: string; records: RecordSummary[]; today: string }) {
  const listed = new Set(records.map((record) => record.id));
  const videoBySong = new Map<string, RecordSummary>();
  for (const record of records) {
    if (record.type === 'video' && record.linkedProjectId && !videoBySong.has(record.linkedProjectId)) {
      videoBySong.set(record.linkedProjectId, record);
    }
  }
  const shown = records.filter((record) => !(record.type === 'video' && record.linkedProjectId && listed.has(record.linkedProjectId)));
  return (
    <ul className="space-y-0.5">
      {shown.map((record) => {
        const untitled = isUntitledRecord(record.title);
        const type = record.type ?? (record.status === 'idea' ? 'idea' : 'song');
        const songLike = type === 'song' || type === 'idea';
        const video = videoBySong.get(record.id);
        const row = songLike
          ? songRowLine({ type, stage: record.stage ?? null }, video ? { details: video.details ?? {} } : null, today)
          : {
              text: projectRowLine({
                type,
                stage: record.stage ?? null,
                details: record.details ?? {},
                songCount: record.songCount,
                doneCount: record.doneCount,
                nextSession: record.nextSession ? sessionWhen(record.nextSession) : null,
              }),
              urgent: false,
            };
        return (
          <li key={record.id}>
            <Link
              href={projectHref(artistId, record.id)}
              className="motion-focus -mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-bg-hover"
            >
              {untitled && !record.coverUrl ? (
                <span aria-hidden className="h-12 w-12 shrink-0 rounded-[10px] border-[1.5px] border-dashed border-stroke-strong" />
              ) : (
                <CoverTile color={record.coverColor} url={record.coverUrl} size={48} />
              )}
              <div className="min-w-0 flex-1">
                <p className={`truncate text-body font-semibold ${untitled ? 'text-content-secondary' : 'text-content-primary'}`}>
                  {untitled ? 'Untitled' : record.title}
                  {songLike ? null : <span className="font-normal text-content-secondary"> · {projectTypeLabel(type)}</span>}
                </p>
                <p className={`truncate text-small ${row.urgent ? 'font-semibold text-brand' : 'text-content-secondary'}`}>{row.text}</p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-content-tertiary" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
