import { describe, expect, it } from 'vitest';
import { defaultMusicForm, type MusicForm } from '@/lib/onboarding-flow';
import { getTemplateStats } from '@/lib/release-templates/loader';
import {
  aheadSummary,
  buildingLines,
  isLastProjectStep,
  nextProjectStep,
  previousProjectStep,
  projectSteps,
  shiftDay,
  stepBlocker,
  weeksAwayLabel,
  weeksUntil,
} from '@/lib/onboarding-steps';

const TODAY = '2026-12-03';
const form = (patch: Partial<MusicForm> = {}): MusicForm => ({ ...defaultMusicForm(TODAY), ...patch });

describe('projectSteps', () => {
  it('asks the four shared questions before anything is picked', () => {
    expect(projectSteps(form({ stage: null }))).toEqual(['stage', 'artist', 'kind', 'name']);
  });

  it('has no day screen for music still being made', () => {
    for (const stage of ['idea', 'recording', 'mixing'] as const) {
      expect(projectSteps(form({ stage }))).toEqual(['stage', 'artist', 'kind', 'name']);
    }
  });

  it('asks when it came out for Already out, with no ahead screen', () => {
    expect(projectSteps(form({ stage: 'out' }))).toEqual(['stage', 'artist', 'kind', 'name', 'when']);
  });

  it('adds what’s ahead only for Ready to release with a day', () => {
    expect(projectSteps(form({ stage: 'ready', noDate: false, date: '2027-01-29' }))).toEqual([
      'stage', 'artist', 'kind', 'name', 'when', 'ahead',
    ]);
    expect(projectSteps(form({ stage: 'ready', noDate: true }))).toEqual(['stage', 'artist', 'kind', 'name', 'when']);
  });

  it('moves forward and back through the list, and knows the last screen', () => {
    const steps = projectSteps(form({ stage: 'ready', noDate: false, date: '2027-01-29' }));
    expect(nextProjectStep(steps, 'name')).toBe('when');
    expect(nextProjectStep(steps, 'ahead')).toBeNull();
    expect(previousProjectStep(steps, 'stage')).toBeNull();
    expect(previousProjectStep(steps, 'when')).toBe('name');
    expect(isLastProjectStep(steps, 'ahead')).toBe(true);
    expect(isLastProjectStep(steps, 'when')).toBe(false);
  });
});

describe('stepBlocker', () => {
  it('needs a stage and an artist, and nothing for kind or name', () => {
    expect(stepBlocker('stage', form({ stage: null }), TODAY)).toBe('Pick where it is now.');
    expect(stepBlocker('artist', form({ artist: '  ' }), TODAY)).toBe('Add the artist.');
    expect(stepBlocker('kind', form(), TODAY)).toBe('');
    expect(stepBlocker('name', form({ name: '' }), TODAY)).toBe('');
  });

  it('refuses a day that has passed, and accepts No date yet', () => {
    expect(stepBlocker('when', form({ stage: 'ready', noDate: false, date: '2026-11-01' }), TODAY)).toBe('That day has passed.');
    expect(stepBlocker('when', form({ stage: 'ready', noDate: true, date: '' }), TODAY)).toBe('');
  });

  it('needs a when for Already out', () => {
    expect(stepBlocker('when', form({ stage: 'out', outWhen: null }), TODAY)).toBe('Pick when it came out.');
    expect(stepBlocker('when', form({ stage: 'out', outWhen: 'day', outDay: '' }), TODAY)).toBe('Pick the day.');
    expect(stepBlocker('when', form({ stage: 'out', outWhen: 'this_week' }), TODAY)).toBe('');
  });
});

describe('days and weeks', () => {
  it('moves a day by whole days across a month and a year', () => {
    expect(shiftDay('2026-12-29', 7)).toBe('2027-01-05');
    expect(shiftDay('2027-01-05', -7)).toBe('2026-12-29');
  });

  it('counts whole weeks, rounded up', () => {
    expect(weeksUntil(TODAY, '2027-01-28')).toBe(8);
    expect(weeksUntil(TODAY, '2026-12-04')).toBe(1);
    expect(weeksUntil(TODAY, TODAY)).toBe(0);
    expect(weeksUntil(TODAY, '2026-11-01')).toBe(0);
  });

  it('labels the weeks in plain words', () => {
    expect(weeksAwayLabel(8)).toBe('8 weeks away');
    expect(weeksAwayLabel(1)).toBe('1 week away');
    expect(weeksAwayLabel(0)).toBe('This week');
  });
});

describe('aheadSummary', () => {
  it('uses the real playbook count for the kind they picked', () => {
    const single = aheadSummary(form({ stage: 'ready', kind: 'single', noDate: false, date: '2027-01-28' }), TODAY);
    expect(single).toEqual({ count: getTemplateStats('single').activityCount, weeks: 8, day: 'Thu 28 Jan' });
    const unsure = aheadSummary(form({ stage: 'ready', kind: 'unsure', noDate: false, date: '2027-01-28' }), TODAY);
    expect(unsure?.count).toBe(getTemplateStats('single').activityCount);
  });

  it('is nothing without a day, or before Ready to release', () => {
    expect(aheadSummary(form({ stage: 'ready', noDate: true }), TODAY)).toBeNull();
    expect(aheadSummary(form({ stage: 'recording' }), TODAY)).toBeNull();
  });
});

describe('buildingLines', () => {
  it('names their own day and the real count', () => {
    const lines = buildingLines(form({ stage: 'ready', noDate: false, date: '2027-01-28', name: 'Love Letters' }), TODAY);
    expect(lines[0]).toBe('8 weeks to Thu 28 Jan');
    expect(lines[1]).toBe(`${getTemplateStats('single').activityCount} things to do, in order`);
    expect(lines[3]).toBe('Opening Love Letters');
  });

  it('never invents a plan for music still being made', () => {
    const lines = buildingLines(form({ stage: 'idea', artist: 'Kanmi Gold', name: '' }), TODAY);
    expect(lines).toEqual(['Adding Kanmi Gold', 'Saving it', 'Opening it']);
  });
});
