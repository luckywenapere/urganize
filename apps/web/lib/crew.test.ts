import { describe, expect, it } from 'vitest';
import {
  CREW_CATEGORIES,
  buildCrewItems,
  crewActionHref,
  crewActionLabel,
  crewCategoryForRole,
  crewChips,
  crewHeadLine,
  crewNeedLines,
  crewRolloutChoice,
  filterCrewItems,
  pickCrewNeed,
  playlistFollowers,
  playlistListenLink,
  type CrewItem,
} from './crew';
import type { DirectoryEntry } from './directory-search';
import type { BrowsablePlaylist } from '@/types/pitching';

const person = (over: Partial<DirectoryEntry> & { userId: string }): DirectoryEntry => ({
  displayName: 'Tunde Ade',
  city: 'Lagos',
  availability: 'open',
  roles: [{ role: 'master_engineer', delivered: 3 }],
  avatarUrl: null,
  ...over,
});

const playlist = (over: Partial<BrowsablePlaylist> & { id: string }): BrowsablePlaylist => ({
  name: 'Afrobeats Fresh Finds',
  curatorName: 'Ada Bello',
  curatorPhotoUrl: null,
  platform: 'spotify',
  genres: ['afrobeats'],
  followerCount: 12400,
  url: 'https://open.spotify.com/playlist/x',
  ...over,
});

const byKind = (items: CrewItem[], kind: CrewItem['kind']) => items.filter((item) => item.kind === kind);

describe('buildCrewItems', () => {
  it('leads with curators, then people, and keeps the partner last', () => {
    const items = buildCrewItems({ people: [person({ userId: 'u1' })], playlists: [playlist({ id: 'p1' })] });
    expect(items.map((item) => item.kind)).toEqual(['curator', 'person', 'distribution']);
  });

  it('groups a curator with several playlists into one card, biggest playlist first', () => {
    const items = buildCrewItems({
      people: [],
      playlists: [
        playlist({ id: 'p1', name: 'Small', followerCount: 900, curatorSlug: 'ada' }),
        playlist({ id: 'p2', name: 'Big', followerCount: 12400, genres: ['amapiano'] }),
      ],
    });
    const [curator] = byKind(items, 'curator');
    expect(curator.kind === 'curator' && curator.playlists.map((p) => p.name)).toEqual(['Big', 'Small']);
    expect(curator.kind === 'curator' && curator.curatorSlug).toBe('ada');
    expect(curator.role).toBe('Playlist curator');
  });

  it('leaves out people whose only roles are not a job you ask for, like a manager', () => {
    const items = buildCrewItems({ people: [person({ userId: 'u1', roles: [{ role: 'manager', delivered: 0 }] })], playlists: [] });
    expect(byKind(items, 'person')).toHaveLength(0);
  });

  it('shows only people open to work, since nobody else can be asked', () => {
    const items = buildCrewItems({
      people: [person({ userId: 'u1', availability: 'closed' }), person({ userId: 'u2', availability: 'selective' })],
      playlists: [],
    });
    expect(byKind(items, 'person')).toHaveLength(0);
  });

  it('keeps the delivered count as a number, never a claim it cannot back', () => {
    const [fresh] = byKind(
      buildCrewItems({ people: [person({ userId: 'u1', roles: [{ role: 'master_engineer', delivered: 0 }] })], playlists: [] }),
      'person'
    );
    expect(fresh.kind === 'person' && fresh.delivered).toBe(0);
  });

  it('follows the Directory rule: an artist is not offered a manager to ask', () => {
    const managerEntry = person({ userId: 'm1', profileType: 'manager', roles: [{ role: 'pr', delivered: 0 }] });
    expect(byKind(buildCrewItems({ people: [managerEntry], playlists: [], viewerType: 'manager' }), 'person')).toHaveLength(0);
    expect(byKind(buildCrewItems({ people: [managerEntry], playlists: [], viewerType: 'artist' }), 'person')).toHaveLength(1);
  });
});

describe('crewChips', () => {
  it('shows All, then only the roles somebody is in, in chip order', () => {
    const items = buildCrewItems({
      people: [person({ userId: 'u1', roles: [{ role: 'graphic_designer', delivered: 0 }] })],
      playlists: [playlist({ id: 'p1' })],
    });
    expect(crewChips(items)).toEqual(['all', 'playlists', 'cover_art', 'distribution']);
  });

  it('never offers a chip that would open an empty list', () => {
    const items = buildCrewItems({ people: [], playlists: [] });
    for (const key of crewChips(items)) {
      expect(filterCrewItems(items, key).length).toBeGreaterThan(0);
    }
  });
});

describe('filterCrewItems', () => {
  const items = buildCrewItems({
    people: [
      person({ userId: 'u1' }),
      person({ userId: 'u2', displayName: 'Ifeoma Kalu', roles: [{ role: 'graphic_designer', delivered: 0 }] }),
    ],
    playlists: [playlist({ id: 'p1' })],
  });

  it('All keeps everything', () => {
    expect(filterCrewItems(items, 'all')).toHaveLength(items.length);
  });

  it('a role keeps only its cards, and mastering and mixing share one chip', () => {
    expect(filterCrewItems(items, 'mix_master').map((item) => item.name)).toEqual(['Tunde Ade']);
    expect(filterCrewItems(items, 'cover_art').map((item) => item.name)).toEqual(['Ifeoma Kalu']);
    expect(filterCrewItems(items, 'distribution').map((item) => item.kind)).toEqual(['distribution']);
    expect(crewCategoryForRole('mix_engineer')).toBe('mix_master');
  });

  it('knows every chip in the row', () => {
    for (const category of CREW_CATEGORIES) expect(() => filterCrewItems(items, category.key)).not.toThrow();
  });
});

describe('pickCrewNeed', () => {
  const releases = [
    { id: 'r1', title: 'Midnight EP', ownerUserId: 'me', status: 'in_progress' as const },
    { id: 'r2', title: 'Old Single', ownerUserId: 'me', status: 'released' as const },
    { id: 'r3', title: 'Not Mine', ownerUserId: 'someone', status: 'in_progress' as const },
  ];
  const task = (over: Record<string, unknown>) => ({
    id: 't',
    releaseId: 'r1',
    templateTaskId: 'w6_cover_art_first_draft',
    assignedToUserId: 'me',
    status: 'todo',
    dueDate: '2026-12-11',
    title: 'Cover art first draft delivered',
    ...over,
  });

  it('names the soonest job one of your own live rollouts still needs someone for', () => {
    expect(pickCrewNeed(releases, [task({})], 'me')).toMatchObject({ releaseId: 'r1', releaseTitle: 'Midnight EP', category: 'cover_art' });
  });

  it('ignores released rollouts and rollouts that are not yours', () => {
    expect(pickCrewNeed(releases, [task({ releaseId: 'r2' })], 'me')).toBeNull();
    expect(pickCrewNeed(releases, [task({ releaseId: 'r3', assignedToUserId: 'someone' })], 'me')).toBeNull();
  });

  it('says nothing when somebody else already has the job, or nobody is signed in', () => {
    expect(pickCrewNeed(releases, [task({ assignedToUserId: 'designer' })], 'me')).toBeNull();
    expect(pickCrewNeed(releases, [task({})], null)).toBeNull();
  });
});

describe('asking', () => {
  const items = buildCrewItems({
    people: [person({ userId: 'u1' })],
    playlists: [playlist({ id: 'p1', curatorSlug: 'ada' })],
  });
  const [curator] = byKind(items, 'curator');
  const [someone] = byKind(items, 'person');
  const [partner] = byKind(items, 'distribution');

  it('sends a curator to that rollout’s Pitch tab, narrowed to them when they have a page', () => {
    expect(crewActionHref(curator, 'r1')).toBe('/home?release=r1&scene=pitch&curator=ada');
    const [plain] = byKind(buildCrewItems({ people: [], playlists: [playlist({ id: 'p1' })] }), 'curator');
    expect(crewActionHref(plain, 'r1')).toBe('/home?release=r1&scene=pitch');
  });

  it('sends distribution to that rollout’s Distribute page', () => {
    expect(crewActionHref(partner, 'r 1')).toBe('/distro/r%201');
  });

  it('has no link for a person, who is asked through a work request instead', () => {
    expect(crewActionHref(someone, 'r1')).toBeNull();
  });

  it('asks people and pitches curators by first name', () => {
    expect(crewActionLabel(someone)).toBe('Ask Tunde');
    expect(crewActionLabel(curator)).toBe('Pitch to Ada');
    expect(crewActionLabel(partner)).toBe('Go to distribution');
  });

  it('says who they are under the name', () => {
    expect(crewHeadLine(someone)).toBe('Master engineer · Lagos');
    expect(crewHeadLine(curator)).toBe('Playlist curator · 1 playlist');
    expect(crewHeadLine(partner)).toBe('Our distribution partner');
  });
});

describe('crewRolloutChoice', () => {
  it('asks which rollout only when there is a real choice', () => {
    expect(crewRolloutChoice(0)).toBe('none');
    expect(crewRolloutChoice(1)).toBe('one');
    expect(crewRolloutChoice(3)).toBe('pick');
  });
});

describe('playlistFollowers', () => {
  it('says nothing rather than zero or an unknown count', () => {
    expect(playlistFollowers(12400)).toBe('12,400 followers');
    expect(playlistFollowers(0)).toBeNull();
    expect(playlistFollowers(null)).toBeNull();
  });
});

describe('playlistListenLink', () => {
  it('keeps the link and platform from the browse', () => {
    const [curator] = buildCrewItems({ people: [], playlists: [playlist({ id: 'p1' })] });
    if (curator.kind !== 'curator') throw new Error('expected a curator');
    expect(playlistListenLink(curator.playlists[0])).toEqual({
      href: 'https://open.spotify.com/playlist/x',
      hint: 'Listen on Spotify, opens in a new tab',
    });
  });

  it('names no app when the platform is other', () => {
    expect(playlistListenLink({ platform: 'other', url: ' https://example.com/mix ' })).toEqual({
      href: 'https://example.com/mix',
      hint: 'Listen, opens in a new tab',
    });
  });

  it('gives no link for anything but a web address, so no row is a dead or unsafe button', () => {
    for (const url of ['', 'spotify:playlist:x', 'javascript:alert(1)']) {
      expect(playlistListenLink({ platform: 'spotify', url })).toBeNull();
    }
  });
});

describe('crewNeedLines', () => {
  const need = { releaseId: 'r1', releaseTitle: 'Midnight EP', role: 'master_engineer' as const, category: 'mix_master' as const, dueDate: '2026-12-21' };

  it('says what is missing, when, and who can help, as a sentence', () => {
    expect(crewNeedLines(need, 2)).toEqual({ title: 'Midnight EP needs a master engineer', detail: 'Due Dec 21. 2 people can help.' });
    expect(crewNeedLines(need, 1).detail).toBe('Due Dec 21. 1 person can help.');
  });

  it('says so plainly when nobody here does it yet', () => {
    expect(crewNeedLines({ ...need, dueDate: null }, 0).detail).toBe('Nobody here does this yet.');
  });

  it('talks about curators and pitches for a playlist need, and keeps PR in capitals', () => {
    const pitches = { ...need, role: 'playlist_curator' as const, category: 'playlists' as const };
    expect(crewNeedLines(pitches, 2)).toEqual({ title: 'Midnight EP needs playlist pitches', detail: 'Due Dec 21. 2 curators can help.' });
    expect(crewNeedLines({ ...need, role: 'pr' }, 1).title).toBe('Midnight EP needs PR');
  });
});
