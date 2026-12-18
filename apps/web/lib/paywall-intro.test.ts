import { describe, expect, it } from 'vitest';

import { emptyCareerDraft, type CareerArtist, type CareerDraft } from '@/lib/career-onboarding';
import { paywallIntro } from '@/lib/paywall-intro';

function draft(over: Partial<CareerDraft>): CareerDraft {
  return { ...emptyCareerDraft(0), ...over };
}
const artist = (over: Partial<CareerArtist>): CareerArtist => ({ name: 'Ayo Bello', next: 'none', date: '', ...over });

describe('paywallIntro', () => {
  it('names the manager’s artist and the release day', () => {
    const intro = paywallIntro(draft({ who: 'manager', artists: [artist({ next: 'music_out', date: '2027-02-14' })] }), 'Kemi Ade');
    expect(intro.eyebrow).toBe('Almost there, Kemi');
    expect(intro.busyTitle).toBe('Getting Ayo Bello’s rollout ready');
    expect(intro.title).toBe('Ayo Bello’s rollout is ready to start.');
    expect(intro.lines).toEqual(['Your release on 14 Feb, week by week', 'Your team on one page', 'Reminders before anything slips']);
  });

  it('speaks to an artist as “you”', () => {
    const intro = paywallIntro(draft({ who: 'artist', artists: [artist({ next: 'music_out', date: '2027-02-14' })] }), 'Ayo');
    expect(intro.title).toBe('Your rollout is ready to start.');
    expect(intro.busyTitle).toBe('Getting your rollout ready');
  });

  it('has no day to name when music is out with no day yet', () => {
    const intro = paywallIntro(draft({ who: 'manager', artists: [artist({ next: 'music_out' })] }), '');
    expect(intro.eyebrow).toBe('Almost there');
    expect(intro.lines[0]).toBe('Your release, week by week');
  });

  it('promises no plan when nothing is coming out', () => {
    const manager = paywallIntro(draft({ who: 'manager', artists: [artist({ next: 'new_music' })] }), '');
    expect(manager.title).toBe('Ayo Bello is ready for a plan.');
    expect(manager.lines[0]).toBe('Ayo Bello, all in one place');
    const self = paywallIntro(draft({ who: 'artist', artists: [artist({ next: 'none' })] }), '');
    expect(self.title).toBe('You’re ready for a plan.');
    expect(self.lines[0]).toBe('Your music, all in one place');
  });

  it('counts a roster', () => {
    const intro = paywallIntro(draft({ who: 'label', artists: [artist({}), artist({ name: 'Tolu' }), artist({ name: '  ' })] }), '');
    expect(intro.title).toBe('Your roster is ready to start.');
    expect(intro.lines[0]).toBe('2 artists, all in one place');
  });

  it('still reads well with no answers at all', () => {
    const intro = paywallIntro(null, '');
    expect(intro.title).toBe('Your team is ready to start.');
    expect(intro.busyTitle).toBe('Getting your team ready');
    expect(intro.lines[0]).toBe('Every release, week by week');
  });
});
