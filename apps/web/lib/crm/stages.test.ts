import { describe, expect, it } from 'vitest';
import {
  CLOSED_REASONS,
  CRM_KINDS,
  STAGES_BY_KIND,
  cleanClosedReason,
  isOpenStage,
  stageFitsKind,
  stageForKindChange,
  stageRank,
} from './stages';

describe('CRM stages', () => {
  it('gives every kind a list that starts at New', () => {
    for (const kind of CRM_KINDS) expect(STAGES_BY_KIND[kind][0]).toBe('new');
  });

  it('matches the approved stages', () => {
    expect(STAGES_BY_KIND.lead).toEqual(['new', 'talking', 'demo_booked', 'trial', 'paying', 'lost']);
    expect(STAGES_BY_KIND.investor).toEqual(['new', 'talking', 'due_diligence', 'committed', 'passed']);
    expect(STAGES_BY_KIND.partner).toEqual(['new', 'talking', 'working_together', 'ended']);
    expect(STAGES_BY_KIND.press).toEqual(STAGES_BY_KIND.partner);
  });

  it('keeps a shared stage when the kind changes, else New', () => {
    expect(stageForKindChange('investor', 'talking')).toBe('talking');
    expect(stageForKindChange('investor', 'trial')).toBe('new');
    expect(stageFitsKind('lead', 'committed')).toBe(false);
  });

  it('ranks stages inside a kind', () => {
    expect(stageRank('lead', 'trial')).toBeGreaterThan(stageRank('lead', 'talking'));
    expect(stageRank('lead', 'committed')).toBe(-1);
  });

  it('accepts only reasons from the list for the closed stages', () => {
    expect(cleanClosedReason('passed', 'Too early')).toBe('Too early');
    expect(cleanClosedReason('passed', 'Too expensive')).toBeNull();
    expect(cleanClosedReason('lost', CLOSED_REASONS.lost[0])).toBe(CLOSED_REASONS.lost[0]);
    expect(cleanClosedReason('talking', 'Too early')).toBeNull();
  });

  it('treats Lost, Passed and Ended as closed', () => {
    expect(isOpenStage('lost')).toBe(false);
    expect(isOpenStage('ended')).toBe(false);
    expect(isOpenStage('committed')).toBe(true);
  });
});
