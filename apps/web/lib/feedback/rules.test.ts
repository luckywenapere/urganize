import { describe, expect, it } from 'vitest';
import {
  CHIPS,
  CHIP_LABEL,
  QUESTION_COPY,
  audioTypeOf,
  computeTrackReport,
  earlyListenerNumber,
  formatClock,
  isAnonymousLink,
  isLinkOpen,
  mostCommonWindow,
  needsCompression,
  parseClock,
  parseMusicKey,
  parseOptionalInt,
  sanitizeChips,
  summaryIsStale,
  titleFromFileName,
  validateCover,
  validateSourceAudio,
  validateStoredAudio,
} from './rules';

describe('who can open a link', () => {
  it('opens personal links when the project takes invites or anyone', () => {
    expect(isLinkOpen({ kind: 'person', access: 'invite', projectDeleted: false })).toBe(true);
    expect(isLinkOpen({ kind: 'person', access: 'link', projectDeleted: false })).toBe(true);
  });
  it('opens the group link only when anyone with the link may listen', () => {
    expect(isLinkOpen({ kind: 'group', access: 'link', projectDeleted: false })).toBe(true);
    expect(isLinkOpen({ kind: 'group', access: 'invite', projectDeleted: false })).toBe(false);
  });
  it('closes everything when the project is team only or deleted', () => {
    for (const kind of ['person', 'group'] as const) {
      expect(isLinkOpen({ kind, access: 'team', projectDeleted: false })).toBe(false);
      expect(isLinkOpen({ kind, access: 'link', projectDeleted: true })).toBe(false);
    }
  });
  it('closes a revoked personal link even when the project is open', () => {
    expect(isLinkOpen({ kind: 'person', access: 'link', projectDeleted: false, inviteRevoked: true })).toBe(false);
  });
  it('only calls the group link anonymous', () => {
    expect(isAnonymousLink('group')).toBe(true);
    expect(isAnonymousLink('person')).toBe(false);
  });
});

describe('what each audience is asked', () => {
  it('asks a DJ about a set and everyone else about replaying', () => {
    expect(QUESTION_COPY.dj.question).toBe('Would you play this in a set?');
    expect(QUESTION_COPY.ar.question).toBe('Would you play this again?');
    expect(QUESTION_COPY.fan.question).toBe('Would you play this again?');
  });
  it('gives every chip a label and keeps ids unique across audiences', () => {
    const ids = Object.values(CHIPS).flat().map((chip) => chip.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(CHIP_LABEL[id]).toBeTruthy();
  });
  it('keeps only the chips this audience was shown, once, in order', () => {
    expect(sanitizeChips('ar', ['mix', 'hook', 'hook', 'longer_intro', 7])).toEqual(['hook', 'mix']);
    expect(sanitizeChips('dj', ['longer_intro'])).toEqual(['longer_intro']);
    expect(sanitizeChips('fan', 'hook')).toEqual([]);
  });
});

describe('files', () => {
  it('falls back to the extension when a phone sends no type', () => {
    expect(audioTypeOf({ name: 'Ohema.WAV', type: '' })).toBe('audio/wav');
    expect(audioTypeOf({ name: 'x.mp3', type: 'audio/mpeg' })).toBe('audio/mpeg');
  });
  it('converts WAV and FLAC, keeps MP3 and M4A as they are', () => {
    expect(needsCompression('audio/wav')).toBe(true);
    expect(needsCompression('audio/flac')).toBe(true);
    expect(needsCompression('audio/mpeg')).toBe(false);
    expect(needsCompression('audio/mp4')).toBe(false);
  });
  it('takes a big WAV in but only stores compressed audio', () => {
    expect(validateSourceAudio({ name: 'a.wav', type: 'audio/wav', size: 120 * 1024 * 1024 }).ok).toBe(true);
    expect(validateSourceAudio({ name: 'a.mp3', type: 'audio/mpeg', size: 120 * 1024 * 1024 }).ok).toBe(false);
    expect(validateSourceAudio({ name: 'a.ogg', type: 'audio/ogg', size: 1000 }).ok).toBe(false);
    expect(validateStoredAudio({ type: 'audio/wav', size: 1000 }).ok).toBe(false);
    expect(validateStoredAudio({ type: 'audio/mpeg', size: 1000 }).ok).toBe(true);
  });
  it('checks covers', () => {
    expect(validateCover({ type: 'image/png', size: 1000 }).ok).toBe(true);
    expect(validateCover({ type: 'image/gif', size: 1000 }).ok).toBe(false);
  });
  it('turns a file name into a title', () => {
    expect(titleFromFileName('Ohema_final_mix.wav')).toBe('Ohema final mix');
    expect(titleFromFileName('.mp3')).toBe('Untitled');
  });
});

describe('fields', () => {
  it('tells "not sent", "clear" and "set" apart', () => {
    expect(parseOptionalInt(undefined, 40, 250)).toBeUndefined();
    expect(parseOptionalInt(null, 40, 250)).toBeNull();
    expect(parseOptionalInt('109', 40, 250)).toBe(109);
    expect(parseOptionalInt(9, 40, 250)).toBe('invalid');
  });
  it('reads a clock time or plain seconds', () => {
    expect(parseClock('0:48')).toBe(48);
    expect(parseClock('1:05')).toBe(65);
    expect(parseClock('65')).toBe(65);
    expect(parseClock('1:75')).toBe('invalid');
    expect(formatClock(65)).toBe('1:05');
    expect(formatClock(null)).toBe('0:00');
  });
  it('reads a key', () => {
    expect(parseMusicKey(' F  min ')).toBe('F min');
    expect(parseMusicKey('')).toBeNull();
    expect(parseMusicKey('x'.repeat(17))).toBe('invalid');
  });
});

describe('the report', () => {
  const plays = [
    { listenerKey: 'a', furthestSeconds: 150, finished: true },
    { listenerKey: 'a', furthestSeconds: 150, finished: true },
    { listenerKey: 'b', furthestSeconds: 112, finished: false },
    { listenerKey: 'c', furthestSeconds: 115, finished: false },
    { listenerKey: 'd', furthestSeconds: 30, finished: false },
  ];
  const reactions = [
    { listenerKey: 'a', kind: 'fire' as const, atSeconds: 48 },
    { listenerKey: 'b', kind: 'fire' as const, atSeconds: 49 },
    { listenerKey: 'c', kind: 'lost' as const, atSeconds: 112 },
  ];
  const responses = [
    { listenerKey: 'a', wouldReplay: true, chips: ['hook', 'beat'] },
    { listenerKey: 'b', wouldReplay: false, chips: ['hook'] },
    { listenerKey: 'c', wouldReplay: null, chips: [] },
  ];
  const report = computeTrackReport({ plays, reactions, responses, durationSeconds: 150, steps: 6 });

  it('counts people, not plays', () => {
    expect(report.listened).toBe(4);
    expect(report.finished).toBe(1);
    expect(report.playedTwice).toBe(1);
  });
  it('counts answers and yeses separately from people who skipped the question', () => {
    expect(report.answered).toBe(2);
    expect(report.wouldReplay).toBe(1);
  });
  it('draws the line from each person furthest point, starting with everyone', () => {
    expect(report.retention[0]).toBe(1);
    expect(report.retention[report.retention.length - 1]).toBe(0.25);
    expect(report.retention).toHaveLength(6);
  });
  it('finds where people stopped and where the fire is', () => {
    expect(report.dropOffSeconds).toBe(112);
    expect(report.peakSeconds).toBe(48);
    expect(report.reactionTotals).toEqual({ fire: 2, lost: 1, again: 0 });
  });
  it('orders chips by count', () => {
    expect(report.chips[0]).toEqual({ id: 'hook', count: 2 });
  });
  it('draws no line without a length, but still counts', () => {
    const blind = computeTrackReport({ plays, reactions, responses, durationSeconds: null });
    expect(blind.retention).toEqual([]);
    expect(blind.listened).toBe(4);
  });
  it('is empty and calm with nothing in', () => {
    const empty = computeTrackReport({ plays: [], reactions: [], responses: [], durationSeconds: 150, steps: 4 });
    expect(empty.listened).toBe(0);
    expect(empty.retention).toEqual([0, 0, 0, 0]);
    expect(empty.dropOffSeconds).toBeNull();
  });
});

describe('small helpers', () => {
  it('needs two values in a window before calling it a pattern', () => {
    expect(mostCommonWindow([30], 10)).toBeNull();
    expect(mostCommonWindow([30, 200, 205], 10)).toBe(200);
  });
  it('numbers early fans from 1', () => {
    expect(earlyListenerNumber(0, false)).toBe(1);
    expect(earlyListenerNumber(26, false)).toBe(27);
    expect(earlyListenerNumber(27, true)).toBe(27);
    expect(earlyListenerNumber(0, true)).toBe(1);
  });
  it('redoes the summary once something new came in', () => {
    expect(summaryIsStale(null, 0)).toBe(false);
    expect(summaryIsStale(null, 3)).toBe(true);
    expect(summaryIsStale(3, 3)).toBe(false);
    expect(summaryIsStale(3, 4)).toBe(true);
  });
});
