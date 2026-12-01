/**
 * The AI's one-line read of a track's feedback (#1460). Pure: the prompt and
 * the clean-up live here so tests hold them; the call is in the report route.
 */

import { CHIP_LABEL, formatClock, type TrackReport } from './rules';
import type { AiMessage } from '@/lib/ai/provider';

export type SummaryComment = { who: string; text: string };

export function buildSummaryMessages(input: {
  title: string;
  artistName: string;
  report: TrackReport;
  comments: SummaryComment[];
}): AiMessage[] {
  const { report } = input;
  const lines = [
    `Song: ${input.title} by ${input.artistName}.`,
    `${report.listened} people listened, ${report.finished} finished it, ${report.playedTwice} played it twice or more.`,
    report.answered > 0 ? `${report.wouldReplay} of ${report.answered} would play it again.` : 'Nobody answered the question yet.',
    report.peakSeconds !== null ? `Most fire reactions around ${formatClock(report.peakSeconds)}.` : '',
    report.dropOffSeconds !== null ? `Most people who stopped early stopped around ${formatClock(report.dropOffSeconds)}.` : '',
    `Reactions: ${report.reactionTotals.fire} this part, ${report.reactionTotals.lost} lost me, ${report.reactionTotals.again} again.`,
    report.chips.length ? `Tags: ${report.chips.map((c) => `${CHIP_LABEL[c.id] ?? c.id} ${c.count}`).join(', ')}.` : '',
    input.comments.length ? 'What people said:' : '',
    ...input.comments.slice(0, 30).map((c) => `- ${c.who}: ${c.text.slice(0, 300)}`),
  ].filter(Boolean);

  return [
    {
      role: 'system',
      content:
        'You read listener feedback on an unreleased song and write ONE or TWO short sentences for the artist and their manager: what people liked, where they lost interest, and one thing worth trying. Use only the data given, never invent a number. Plain everyday English a 12 year old understands. No markdown, no emoji, no dashes between clauses, no quotation marks. Under 45 words.',
    },
    { role: 'user', content: lines.join('\n') },
  ];
}

/** Trim what came back to a clean one-paragraph line, or null if unusable. */
export function cleanSummary(raw: string): string | null {
  const text = String(raw || '')
    .replace(/[*#`_>]/g, '')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length < 8) return null;
  return text.length > 400 ? `${text.slice(0, 397).replace(/\s+\S*$/, '')}...` : text;
}
