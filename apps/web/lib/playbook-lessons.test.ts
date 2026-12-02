import { describe, expect, it } from 'vitest';

import {
  anonymizeLesson,
  buildLessonAiMessages,
  buildLessonSignals,
  buildTemplateLesson,
  guessLessonArea,
  hasLessonWorthySignal,
  isLessonDue,
  parseLessonAiResponse,
  teamLessonsPromptBlock,
  validateLessonDecision,
  type LessonTask,
} from './playbook-lessons';

const now = new Date('2026-12-02T12:00:00Z');

describe('isLessonDue', () => {
  const base = { status: 'released', metadata: {}, signalCount: 2, now };
  it('opens a week after release day', () => {
    expect(isLessonDue({ ...base, releaseDate: '2026-11-26' })).toBe(false);
    expect(isLessonDue({ ...base, releaseDate: '2026-11-25' })).toBe(true);
  });
  it('closes after sixty days', () => {
    expect(isLessonDue({ ...base, releaseDate: '2026-10-03' })).toBe(true);
    expect(isLessonDue({ ...base, releaseDate: '2026-10-02' })).toBe(false);
  });
  it('never for a test, archived, undated or signal-less rollout', () => {
    expect(isLessonDue({ ...base, releaseDate: '2026-11-20', metadata: { test_release: true } })).toBe(false);
    expect(isLessonDue({ ...base, releaseDate: '2026-11-20', status: 'archived' })).toBe(false);
    expect(isLessonDue({ ...base, releaseDate: null })).toBe(false);
    expect(isLessonDue({ ...base, releaseDate: '2026-11-20', signalCount: 0 })).toBe(false);
  });
});

const tasks: LessonTask[] = [
  { id: 'a', title: 'Brief the designer', status: 'done', dueDate: '2026-10-01', completedAt: '2026-10-09', planKey: true },
  { id: 'b', title: 'Pitch to playlists', status: 'done', dueDate: '2026-10-10', completedAt: '2026-10-10', planKey: true },
  { id: 'c', title: 'Post the teaser', status: 'done', dueDate: '2026-10-12', completedAt: '2026-10-12', planKey: false },
];

describe('buildLessonSignals', () => {
  it('puts the change answer first, then notes, then late, then on time', () => {
    const signals = buildLessonSignals({
      tasks,
      outcomes: [
        { taskId: 'c', outcome: 'went_well', note: 'The 6pm post did best' },
        { taskId: 'b', outcome: 'not_to_plan', note: 'Curators wanted it three weeks early' },
      ],
      changeAnswer: '  start the artwork earlier  ',
    });
    expect(signals.map((signal) => signal.kind)).toEqual(['change', 'not_to_plan', 'went_well', 'late', 'on_time']);
    expect(signals[0]).toEqual({ kind: 'change', text: 'start the artwork earlier' });
    expect(signals[3]).toEqual({ kind: 'late', task: 'Brief the designer', daysLate: 8 });
  });

  it('ignores outcomes with no note, and only reads key activities for dates when there are any', () => {
    const signals = buildLessonSignals({
      tasks,
      outcomes: [{ taskId: 'c', outcome: 'went_well', note: '   ' }],
      changeAnswer: null,
    });
    expect(signals.find((signal) => signal.kind === 'went_well')).toBeUndefined();
    expect(signals.some((signal) => 'task' in signal && signal.task === 'Post the teaser')).toBe(false);
  });

  it('a day late is not a lesson', () => {
    const signals = buildLessonSignals({
      tasks: [{ id: 'x', title: 'X', status: 'done', dueDate: '2026-10-01', completedAt: '2026-10-02' }],
      outcomes: [],
      changeAnswer: null,
    });
    expect(signals).toEqual([]);
  });

  it('on time alone is not worth a lesson', () => {
    expect(hasLessonWorthySignal([{ kind: 'on_time', task: 'X' }])).toBe(false);
    expect(hasLessonWorthySignal([{ kind: 'late', task: 'X', daysLate: 3 }])).toBe(true);
  });
});

describe('buildTemplateLesson', () => {
  it('uses the strongest signal', () => {
    expect(buildTemplateLesson([{ kind: 'late', task: 'Brief the designer', daysLate: 8 }])).toEqual({
      area: 'design',
      title: 'Start brief the designer earlier',
      body: 'It finished 8 days after it was due on this release.',
    });
    expect(buildTemplateLesson([{ kind: 'change', text: 'pitch playlists sooner' }])?.title).toBe('Pitch playlists sooner');
  });
  it('returns null with nothing to learn', () => {
    expect(buildTemplateLesson([{ kind: 'on_time', task: 'X' }])).toBeNull();
    expect(buildTemplateLesson([])).toBeNull();
  });
});

describe('guessLessonArea', () => {
  it('maps common words', () => {
    expect(guessLessonArea('Pitch to curators earlier')).toBe('promotion');
    expect(guessLessonArea('Upload to the distributor sooner')).toBe('music_business');
    expect(guessLessonArea('Agree the fee before the show')).toBe('negotiation');
    expect(guessLessonArea('Keep the team in one place')).toBe('operations');
  });
});

describe('the AI', () => {
  it('sends the signals and no invented data', () => {
    const [system, user] = buildLessonAiMessages({
      releaseTitle: 'Lagos Rain',
      signals: [{ kind: 'late', task: 'Brief the designer', daysLate: 8 }],
    });
    expect(system.content).toContain('never invent numbers');
    expect(user.content).toContain('Finished 8 days late: Brief the designer');
  });
  it('parses a good answer and rejects a bad one', () => {
    expect(parseLessonAiResponse('```json\n{"area":"design","title":"Brief the designer earlier.","why":"the art came in late"}\n```')).toEqual({
      area: 'design',
      title: 'Brief the designer earlier',
      body: 'The art came in late.',
    });
    expect(parseLessonAiResponse('{"area":"cooking","title":"x y z","why":"a"}')).toBeNull();
    expect(parseLessonAiResponse('not json')).toBeNull();
    expect(parseLessonAiResponse('{"area":"design","title":"ok","why":"a"}')).toBeNull();
  });
  it('strips em dashes and markdown', () => {
    const parsed = parseLessonAiResponse('{"area":"promotion","title":"**Pitch early**","why":"Curators — busy"}');
    expect(parsed).toEqual({ area: 'promotion', title: 'Pitch early', body: 'Curators, busy.' });
  });
});

describe('anonymizeLesson', () => {
  it('removes names, numbers, handles and links', () => {
    const out = anonymizeLesson(
      {
        title: 'Post the Lagos Rain video at 6pm',
        body: 'Dorian got 540 clicks (44%) from @dorianmusic, see https://x.com/a and email a@b.co after 3 days.',
      },
      { artistName: 'Dorian', releaseTitle: 'Lagos Rain' }
    );
    expect(out.title).toBe('Post the the release video at');
    expect(out.body).not.toMatch(/\d|Dorian|@|https|a@b/);
    expect(out.body).toContain('the artist got clicks');
  });
  it('does not cut a name out of the middle of a word', () => {
    const out = anonymizeLesson({ title: 'Ade and Adekunle', body: 'x' }, { artistName: 'Ade' });
    expect(out.title).toBe('the artist and Adekunle');
  });
});

describe('validateLessonDecision', () => {
  it('accepts save and dismiss', () => {
    expect(validateLessonDecision({ action: 'save' })).toEqual({ ok: true, value: { action: 'save', share: false } });
    expect(validateLessonDecision({ action: 'save', share: true })).toEqual({ ok: true, value: { action: 'save', share: true } });
    expect(validateLessonDecision({ action: 'dismiss', share: true })).toEqual({ ok: true, value: { action: 'dismiss' } });
  });
  it('sharing is off unless it is exactly true', () => {
    expect(validateLessonDecision({ action: 'save', share: 'yes' }).ok).toBe(false);
    expect(validateLessonDecision({ action: 'delete' }).ok).toBe(false);
    expect(validateLessonDecision(null).ok).toBe(false);
  });
});

describe('teamLessonsPromptBlock', () => {
  it('is empty with no lessons and capped at five', () => {
    expect(teamLessonsPromptBlock([])).toBe('');
    const lessons = Array.from({ length: 7 }, (_, index) => ({ title: `L${index}`, body: 'b', area: 'design' as const }));
    const block = teamLessonsPromptBlock(lessons);
    expect(block).toContain('L4');
    expect(block).not.toContain('L5');
  });
});
