import { describe, expect, it } from 'vitest';
import { feedbackIdentity, feedbackNote, waitlistLeadType, waitlistName, waitlistNote, wantsCall, wantsCallFollowup, type FeedbackEntry } from './inflow';

const answer = (over: Partial<FeedbackEntry>): FeedbackEntry => ({
  id: 'f1', userId: null, accountEmail: null, feel: 'very', mainUse: '', bestFor: '', better: '', help: [], contact: '', name: '', createdAt: '2026-12-02T10:00:00Z', ...over,
});

describe('waitlist', () => {
  it('guesses the type from the role they picked', () => {
    expect(waitlistLeadType('artist_manager')).toBe('manager');
    expect(waitlistLeadType('label_manager_executive')).toBe('label');
    expect(waitlistLeadType('independent_artist')).toBe('artist');
    expect(waitlistLeadType(null)).toBeNull();
  });
  it('writes a short joined note and a name', () => {
    const entry = { id: 1, email: 'ngozi@x.ng', name: ' ', phone: null, role: 'artist_manager', source: 'linkedin', createdAt: '2026-11-28T10:00:00Z' };
    expect(waitlistNote(entry, () => '28 Nov')).toBe('Joined the waitlist on 28 Nov. Artist manager. Came via linkedin.');
    expect(waitlistName(entry)).toBe('ngozi');
  });
});

describe('feedback', () => {
  it('finds the sender by account email first, then what they typed', () => {
    expect(feedbackIdentity(answer({ accountEmail: 'A@x.ng', contact: '0802 123 4567' }))).toMatchObject({ email: 'a@x.ng', phone: null });
    expect(feedbackIdentity(answer({ contact: 'bola@y.ng', name: 'Bola Peters' }))).toEqual({ email: 'bola@y.ng', phone: null, name: 'Bola Peters' });
    expect(feedbackIdentity(answer({ contact: '+234 802 123 4567', name: 'Bola' }))?.phone).toBeTruthy();
    expect(feedbackIdentity(answer({}))).toBeNull();
  });
  it('writes what they said, and spots a call', () => {
    const entry = answer({ mainUse: 'Planning two releases', help: ['call'] });
    expect(feedbackNote(entry)).toContain('“Very disappointed”');
    expect(feedbackNote(entry)).toContain('Main use: Planning two releases');
    expect(wantsCall(entry)).toBe(true);
    expect(wantsCall(answer({ help: ['new_screens'] }))).toBe(false);
  });
  it('only makes a call follow-up for an answer from the last 7 days', () => {
    const now = new Date('2026-12-03T12:00:00Z');
    expect(wantsCallFollowup(answer({ help: ['call'], createdAt: '2026-12-02T10:00:00Z' }), now)).toBe(true);
    expect(wantsCallFollowup(answer({ help: ['call'], createdAt: '2026-11-26T12:00:00Z' }), now)).toBe(true);
    expect(wantsCallFollowup(answer({ help: ['call'], createdAt: '2026-11-26T11:59:00Z' }), now)).toBe(false);
    expect(wantsCallFollowup(answer({ help: ['call'], createdAt: '2026-08-01T10:00:00Z' }), now)).toBe(false);
    expect(wantsCallFollowup(answer({ help: ['new_screens'], createdAt: '2026-12-03T10:00:00Z' }), now)).toBe(false);
  });
});
