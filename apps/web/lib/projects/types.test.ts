import { describe, expect, it } from 'vitest';
import {
  PROJECT_TYPES,
  STAGES_BY_TYPE,
  firstStage,
  isProjectType,
  isStageForType,
  stageIndex,
  canTurnInto,
  typeAndStageForNewRecord,
  startingTypeAndStage,
} from './types';

describe('project types', () => {
  it('has the five types, Release excluded (Show joined on 18 Dec 2026, #1623)', () => {
    expect([...PROJECT_TYPES]).toEqual(['idea', 'song', 'video', 'deal', 'show']);
    expect(isProjectType('release')).toBe(false);
    expect(isProjectType('show')).toBe(true);
    expect(isProjectType('song')).toBe(true);
  });

  it('matches the stages the database check allows', () => {
    expect(STAGES_BY_TYPE.idea).toEqual([]);
    expect(STAGES_BY_TYPE.song).toEqual(['idea', 'writing', 'recording', 'mixing', 'mastered']);
    expect(STAGES_BY_TYPE.video).toEqual(['treatment', 'prep', 'shoot', 'edit', 'final']);
    expect(STAGES_BY_TYPE.show).toEqual(['booked', 'prep', 'show_day', 'debrief']);
    expect(STAGES_BY_TYPE.deal).toEqual(['talks', 'signed', 'approval', 'live', 'paid']);
  });

  it('only accepts a stage that belongs to its type', () => {
    expect(isStageForType('song', 'mixing')).toBe(true);
    expect(isStageForType('deal', 'mixing')).toBe(false);
    expect(isStageForType('idea', null)).toBe(true);
    expect(isStageForType('idea', 'writing')).toBe(false);
    expect(isStageForType('song', null)).toBe(false);
  });

  it('gives each type its first stage, and none for an idea', () => {
    expect(firstStage('idea')).toBeNull();
    expect(firstStage('song')).toBe('idea');
    expect(firstStage('video')).toBe('treatment');
    expect(firstStage('deal')).toBe('talks');
  });

  it('says where a stage sits, -1 for one that does not belong', () => {
    expect(stageIndex('song', 'mixing')).toBe(3);
    expect(stageIndex('song', 'paid')).toBe(-1);
    expect(stageIndex('idea', null)).toBe(-1);
  });

  it('lets only an idea change type', () => {
    expect(canTurnInto('idea', 'song')).toBe(true);
    expect(canTurnInto('idea', 'deal')).toBe(true);
    expect(canTurnInto('idea', 'idea')).toBe(false);
    expect(canTurnInto('video', 'deal')).toBe(false);
    expect(canTurnInto('song', 'video')).toBe(false);
  });
});

describe('typeAndStageForNewRecord', () => {
  it('starts an idea as an idea with no stage', () => {
    expect(typeAndStageForNewRecord('idea')).toEqual({ type: 'idea', stage: null });
  });
  it('starts a making project as a song at its first song stage', () => {
    expect(typeAndStageForNewRecord('making')).toEqual({ type: 'song', stage: 'writing' });
    expect(typeAndStageForNewRecord('making', 'mixing')).toEqual({ type: 'song', stage: 'mixing' });
    expect(typeAndStageForNewRecord('making', 'done')).toEqual({ type: 'song', stage: 'mastered' });
    expect(typeAndStageForNewRecord('making', 'nonsense')).toEqual({ type: 'song', stage: 'writing' });
  });
});

describe('startingTypeAndStage', () => {
  it('starts each type at its first step, a song at Writing', () => {
    expect(startingTypeAndStage('idea')).toEqual({ type: 'idea', stage: null });
    expect(startingTypeAndStage('song')).toEqual({ type: 'song', stage: 'writing' });
    expect(startingTypeAndStage('song', 'mixing')).toEqual({ type: 'song', stage: 'mixing' });
    expect(startingTypeAndStage('video')).toEqual({ type: 'video', stage: 'treatment' });
    expect(startingTypeAndStage('deal')).toEqual({ type: 'deal', stage: 'talks' });
  });
});
