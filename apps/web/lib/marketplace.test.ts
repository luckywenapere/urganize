import { describe, expect, it } from 'vitest';
import {
  MARKETPLACE_CATEGORIES,
  buildMarketplaceItems,
  filterMarketplaceItems,
  marketplaceBookHref,
  marketplaceCategoryForRole,
  marketplaceNeedLines,
  pickMarketplaceNeed,
  type MarketplaceItem,
} from './marketplace';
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
  curatorName: 'Afro Fresh Picks',
  curatorPhotoUrl: null,
  platform: 'spotify',
  genres: ['afrobeats'],
  followerCount: 12400,
  url: 'https://open.spotify.com/playlist/x',
  ...over,
});

describe('buildMarketplaceItems', () => {
  it('always leads with the distribution partner, then curators, then people', () => {
    const items = buildMarketplaceItems({
      people: [person({ userId: 'u1' })],
      playlists: [playlist({ id: 'p1' })],
    });
    expect(items.map((item) => item.kind)).toEqual(['distribution', 'curator', 'person']);
  });

  it('groups a curator with several playlists into one row and adds the followers up', () => {
    const items = buildMarketplaceItems({
      people: [],
      playlists: [
        playlist({ id: 'p1', followerCount: 10000, curatorSlug: 'afro-fresh' }),
        playlist({ id: 'p2', name: 'Late Night', followerCount: 2400, genres: ['amapiano'] }),
      ],
    });
    const curators = items.filter((item) => item.kind === 'curator');
    expect(curators).toHaveLength(1);
    expect(curators[0].what).toBe('2 playlists');
    expect(curators[0].aside).toBe('12,400 followers');
    expect(curators[0].kind === 'curator' && curators[0].curatorSlug).toBe('afro-fresh');
  });

  it('leaves out people whose only roles have no category, like a manager', () => {
    const items = buildMarketplaceItems({
      people: [person({ userId: 'u1', roles: [{ role: 'manager', delivered: 0 }] })],
      playlists: [],
    });
    expect(items.some((item) => item.kind === 'person')).toBe(false);
  });

  it('shows only people open to work, since nobody else can be asked', () => {
    const items = buildMarketplaceItems({
      people: [
        person({ userId: 'u1', availability: 'closed' }),
        person({ userId: 'u2', availability: 'selective' }),
      ],
      playlists: [],
    });
    expect(items.some((item) => item.kind === 'person')).toBe(false);
  });

  it('says how many rollouts a person delivered, and never prints zero', () => {
    const [, delivered] = buildMarketplaceItems({ people: [person({ userId: 'u1' })], playlists: [] });
    expect(delivered.aside).toBe('3 delivered');
    const [, fresh] = buildMarketplaceItems({
      people: [person({ userId: 'u2', roles: [{ role: 'master_engineer', delivered: 0 }] })],
      playlists: [],
    });
    expect(fresh.aside).toBe('Open to work');
    const [, one] = buildMarketplaceItems({
      people: [person({ userId: 'u3', roles: [{ role: 'master_engineer', delivered: 1 }] })],
      playlists: [],
    });
    expect(one.aside).toBe('1 delivered');
  });
});

describe('who may ask whom', () => {
  it('follows the Directory rule: an artist is not offered a manager to book', () => {
    const managerEntry = person({ userId: 'm1', profileType: 'manager', roles: [{ role: 'pr', delivered: 0 }] });
    const asManager = buildMarketplaceItems({ people: [managerEntry], playlists: [], viewerType: 'manager' });
    expect(asManager.some((item) => item.kind === 'person')).toBe(false);
    const asArtist = buildMarketplaceItems({ people: [managerEntry], playlists: [], viewerType: 'artist' });
    expect(asArtist.some((item) => item.kind === 'person')).toBe(true);
  });
});

describe('filterMarketplaceItems', () => {
  const items: MarketplaceItem[] = buildMarketplaceItems({
    people: [
      person({ userId: 'u1' }),
      person({ userId: 'u2', displayName: 'Ifeoma K.', roles: [{ role: 'graphic_designer', delivered: 0 }] }),
    ],
    playlists: [playlist({ id: 'p1' })],
  });

  it('All with no words keeps everything', () => {
    expect(filterMarketplaceItems(items, 'all', '')).toHaveLength(items.length);
  });

  it('a category keeps only its rows', () => {
    expect(filterMarketplaceItems(items, 'mastering', '').map((item) => item.name)).toEqual(['Tunde Ade']);
    expect(filterMarketplaceItems(items, 'distribution', '').map((item) => item.kind)).toEqual(['distribution']);
    expect(filterMarketplaceItems(items, 'playlists', '').map((item) => item.kind)).toEqual(['curator']);
  });

  it('search matches the name or what they do, any case, and ignores spaces at the ends', () => {
    expect(filterMarketplaceItems(items, 'all', '  ifeoma ').map((item) => item.name)).toEqual(['Ifeoma K.']);
    expect(filterMarketplaceItems(items, 'all', 'master').map((item) => item.name)).toEqual(['Tunde Ade']);
  });

  it('every category in the chip row is known to the filter', () => {
    for (const category of MARKETPLACE_CATEGORIES) {
      expect(() => filterMarketplaceItems(items, category.key, '')).not.toThrow();
    }
  });
});

describe('marketplaceCategoryForRole', () => {
  it('maps the jobs a rollout hires for to a chip, and nothing else', () => {
    expect(marketplaceCategoryForRole('master_engineer')).toBe('mastering');
    expect(marketplaceCategoryForRole('graphic_designer')).toBe('artwork');
    expect(marketplaceCategoryForRole('videographer')).toBe('video');
    expect(marketplaceCategoryForRole('manager')).toBeNull();
  });
});

describe('pickMarketplaceNeed', () => {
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
    const need = pickMarketplaceNeed(releases, [task({})], 'me');
    expect(need).toMatchObject({ releaseId: 'r1', releaseTitle: 'Midnight EP', category: 'artwork' });
  });

  it('ignores released rollouts and rollouts that are not yours', () => {
    expect(pickMarketplaceNeed(releases, [task({ releaseId: 'r2' })], 'me')).toBeNull();
    expect(pickMarketplaceNeed(releases, [task({ releaseId: 'r3', assignedToUserId: 'someone' })], 'me')).toBeNull();
  });

  it('says nothing when somebody else already has the job', () => {
    expect(pickMarketplaceNeed(releases, [task({ assignedToUserId: 'designer' })], 'me')).toBeNull();
  });

  it('says nothing without a signed-in person', () => {
    expect(pickMarketplaceNeed(releases, [task({})], null)).toBeNull();
  });
});

describe('marketplaceBookHref', () => {
  const [distro, curator] = buildMarketplaceItems({
    people: [],
    playlists: [playlist({ id: 'p1', curatorSlug: 'afro-fresh' })],
  });

  it('sends distribution to that rollout’s Distribute page', () => {
    expect(marketplaceBookHref(distro, 'r 1')).toBe('/dashboard/distribute/r%201');
  });

  it('sends a curator to that rollout’s Pitch tab, narrowed to them when they have a page', () => {
    expect(marketplaceBookHref(curator, 'r1')).toBe('/dashboard?release=r1&scene=pitch&curator=afro-fresh');
  });

  it('opens the plain Pitch tab for a curator with no public page', () => {
    const [, plain] = buildMarketplaceItems({ people: [], playlists: [playlist({ id: 'p1' })] });
    expect(marketplaceBookHref(plain, 'r1')).toBe('/dashboard?release=r1&scene=pitch');
  });

  it('has no link for a person, who is asked through a work request instead', () => {
    const [, p] = buildMarketplaceItems({ people: [person({ userId: 'u1' })], playlists: [] });
    expect(marketplaceBookHref(p, 'r1')).toBeNull();
  });
});

describe('marketplaceNeedLines', () => {
  const need = { releaseId: 'r1', releaseTitle: 'Midnight EP', role: 'master_engineer' as const, category: 'mastering' as const, dueDate: '2026-12-11' };

  it('says what is missing and when, with the count as a sentence', () => {
    expect(marketplaceNeedLines(need, 6)).toEqual({ title: 'Midnight EP needs a master engineer', detail: 'Due Dec 11. 6 here.' });
  });

  it('uses the right article, keeps PR in capitals, and handles one and none', () => {
    expect(marketplaceNeedLines({ ...need, role: 'pr' }, 1).title).toBe('Midnight EP needs PR');
    expect(marketplaceNeedLines(need, 1).detail).toBe('Due Dec 11. 1 here.');
    expect(marketplaceNeedLines({ ...need, dueDate: null }, 0).detail).toBe('Nobody here yet.');
  });
});
