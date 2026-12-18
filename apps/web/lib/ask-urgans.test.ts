import { describe, expect, it } from 'vitest';
import { askUrgansTarget } from './ask-urgans';

describe('askUrgansTarget', () => {
  it('treats Artists, the new front door, like any other page (#876)', () => {
    expect(askUrgansTarget('/artistes', false)).toBe('chat-page');
    expect(askUrgansTarget('/artistes', true)).toBe('drawer');
  });

  it('opens the drawer on any other desktop page', () => {
    expect(askUrgansTarget('/home', true)).toBe('drawer');
    expect(askUrgansTarget('/settings', true)).toBe('drawer');
  });

  it('opens the full chat on any other phone page', () => {
    expect(askUrgansTarget('/home', false)).toBe('chat-page');
  });

  it('stays on the full chat when already there, at every width', () => {
    expect(askUrgansTarget('/chappi', false)).toBe('chat-page');
    expect(askUrgansTarget('/chappi', true)).toBe('chat-page');
  });
});
