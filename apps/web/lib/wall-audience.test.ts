import { describe, expect, it } from 'vitest';
import { resolveWallAudience } from './wall-audience';

describe('resolveWallAudience', () => {
  it('knows a free pass, which the server sends with no team', () => {
    expect(resolveWallAudience({ freePass: true, team: null })).toBe('free_pass');
  });

  it('never calls a person a teammate when the team did not load', () => {
    expect(resolveWallAudience({ freePass: false, team: null })).toBe('unknown');
  });

  it('tells the person who can pay from a teammate', () => {
    expect(resolveWallAudience({ freePass: false, team: { isOwnerOrAdmin: true } })).toBe('owner');
    expect(resolveWallAudience({ freePass: false, team: { isOwnerOrAdmin: false } })).toBe('member');
  });
});
