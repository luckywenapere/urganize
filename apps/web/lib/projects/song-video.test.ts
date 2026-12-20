import { describe, expect, it } from 'vitest';
import type { ProjectDetails } from '@/lib/projects/details';
import { daysUntil, songRowLine, videoCardState } from '@/lib/projects/song-video';

const TODAY = '2026-12-10';

describe('daysUntil', () => {
  it('counts whole days either side of today', () => {
    expect(daysUntil(TODAY, '2026-12-14')).toBe(4);
    expect(daysUntil(TODAY, TODAY)).toBe(0);
    expect(daysUntil(TODAY, '2026-12-08')).toBe(-2);
    expect(daysUntil('2026-12-31', '2027-01-01')).toBe(1);
  });
});

describe('videoCardState', () => {
  it('starts at no shoot day, with one button to set it and no money', () => {
    const state = videoCardState({}, TODAY);
    expect(state.headline).toBe('No shoot day yet');
    expect(state.step).toBe('Planning');
    expect(state.action.kind).toBe('set_shoot');
    expect(state.money).toBeNull();
  });

  it('counts down to the shoot and names the place and director', () => {
    const state = videoCardState({ shoot_date: '2026-12-14', shoot_place: 'Lekki', director: 'Dami' }, TODAY);
    expect(state.headline).toBe('Shoot in 4 days');
    expect(state.line).toBe('14 Dec in Lekki. Dami is directing.');
    expect(state.action.kind).toBe('details');
  });

  it('says today and tomorrow in words', () => {
    expect(videoCardState({ shoot_date: TODAY }, TODAY).headline).toBe('Shoot is today');
    expect(videoCardState({ shoot_date: '2026-12-11' }, TODAY).headline).toBe('Shoot is tomorrow');
  });

  it('waits for the first cut once the shoot has passed', () => {
    const state = videoCardState({ shoot_date: '2026-12-08' }, TODAY);
    expect(state.headline).toBe('Waiting for the first cut');
    expect(state.line).toBe('Shot on 8 Dec. Add the link when the edit comes in.');
  });

  it('puts a cut to watch ahead of the shoot, and the final ahead of the rough cut', () => {
    const rough = videoCardState({ shoot_date: '2026-12-14', rough_cut_url: 'https://x.io/r', director: 'Dami' }, TODAY);
    expect(rough.headline).toBe('A rough cut is ready');
    expect(rough.line).toBe('From Dami. Watch it and send your notes.');
    expect(rough.action).toEqual({ kind: 'watch', label: 'Watch', url: 'https://x.io/r' });
    const final = videoCardState({ rough_cut_url: 'https://x.io/r', final_url: 'https://x.io/f' }, TODAY);
    expect(final.action).toEqual({ kind: 'watch', label: 'Watch', url: 'https://x.io/f' });
  });

  it('shows money only once a budget is typed', () => {
    expect(videoCardState({ spent_kobo: 100 }, TODAY).money).toBeNull();
    const money = videoCardState({ budget_kobo: 250_000_000, spent_kobo: 180_000_000 }, TODAY).money;
    expect(money?.percent).toBe(72);
    expect(money?.over).toBe(false);
  });

  it('never puts an em dash in anything it says', () => {
    const cases: ProjectDetails[] = [{}, { shoot_date: '2026-12-14' }, { shoot_date: '2026-12-01' }, { rough_cut_url: 'https://a.b' }, { final_url: 'https://a.b' }];
    for (const details of cases) {
      const s = videoCardState(details, TODAY);
      expect(`${s.headline} ${s.line} ${s.step}`).not.toMatch(/—/);
    }
  });
});

describe('songRowLine', () => {
  const song = { type: 'song' as const, stage: 'mixing' };

  it('shows the stage when there is nothing more urgent', () => {
    expect(songRowLine(song, null, TODAY)).toEqual({ text: 'Mixing', urgent: false });
    expect(songRowLine({ type: 'song', stage: null }, null, TODAY).text).toBe('Writing');
  });

  it('calls an idea an idea', () => {
    expect(songRowLine({ type: 'idea', stage: null }, null, TODAY).text).toBe('Idea');
  });

  it('puts a cut to watch first, and marks it urgent', () => {
    expect(songRowLine(song, { details: { rough_cut_url: 'https://a.b', shoot_date: TODAY } }, TODAY)).toEqual({ text: 'Rough cut ready', urgent: true });
    expect(songRowLine(song, { details: { final_url: 'https://a.b' } }, TODAY)).toEqual({ text: 'Final cut ready', urgent: true });
  });

  it('shows a shoot within a week, but not one far off or past', () => {
    expect(songRowLine(song, { details: { shoot_date: '2026-12-14' } }, TODAY).text).toBe('Video shoot in 4 days');
    expect(songRowLine(song, { details: { shoot_date: TODAY } }, TODAY)).toEqual({ text: 'Video shoot today', urgent: true });
    expect(songRowLine(song, { details: { shoot_date: '2027-02-01' } }, TODAY).text).toBe('Mixing');
    expect(songRowLine(song, { details: { shoot_date: '2026-12-01' } }, TODAY).text).toBe('Mixing');
  });

  it('a video with nothing set adds nothing to the row', () => {
    expect(songRowLine(song, { details: {} }, TODAY).text).toBe('Mixing');
  });
});
