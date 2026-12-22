import { describe, expect, it } from 'vitest';
import {
  assistantHeaderFor,
  chatBoxOpensAssistant,
  chatBoxPlaceholder,
  chatCloseTarget,
  fingerReach,
  readPhoneTabsQuery,
  resolvePhoneTabs,
  swipeAreaForPath,
  swipeDocumentTitle,
  swipeLitTab,
  swipePagesFor,
  swipeTabForPath,
  swipeTabIndex,
  swipeTabsFor,
  swipeUnderline,
} from './swipe-nav';

// The phone in three tabs (#1621, mock docs/mocks/phone-three-tabs, plan
// docs/notes/2026-12-18-phone-three-tabs-plan.md): Home, Artists, Team, with
// the assistant only as the box at the bottom. Off unless the account asks.

describe('the three-tabs switch', () => {
  it('is on for everyone unless the account says two, and the kill switch wins', () => {
    expect(resolvePhoneTabs({ metadata: {} })).toBe('three');
    expect(resolvePhoneTabs({ metadata: null })).toBe('three');
    expect(resolvePhoneTabs({ metadata: { phone_tabs: true } })).toBe('three');
    expect(resolvePhoneTabs({ metadata: { phone_tabs: 'three' } })).toBe('three');
    expect(resolvePhoneTabs({ metadata: { phone_tabs: 'two' } })).toBe('two');
    expect(resolvePhoneTabs({ allOff: true, metadata: {} })).toBe('two');
    expect(resolvePhoneTabs({ allOff: true, metadata: { phone_tabs: 'three' } })).toBe('two');
  });

  it('reads ?tabs= as three, two or nothing', () => {
    expect(readPhoneTabsQuery('three')).toBe('three');
    expect(readPhoneTabsQuery('two')).toBe('two');
    expect(readPhoneTabsQuery('3')).toBeNull();
    expect(readPhoneTabsQuery(null)).toBeNull();
  });
});

describe('two tabs stay exactly as they are', () => {
  it('keeps Home (the artist list) and Ask Chappi, then the rollout chats and Settings', () => {
    expect(swipeTabsFor('two').map((tab) => tab.key)).toEqual(['artists', 'urgans']);
    expect(swipePagesFor('two').map((tab) => tab.key)).toEqual(['artists', 'urgans', 'sessions', 'settings']);
    expect(swipeTabForPath('/home', null, 'two')).toBe('artists');
    expect(swipeTabForPath('/team', null, 'two')).toBeNull();
    expect(fingerReach(0, 'two')).toBe(3);
    expect(fingerReach(3, 'two')).toBe(4);
  });
});

describe('three tabs', () => {
  it('are Home, Artists and Team, in that order, with no assistant tab', () => {
    expect(swipeTabsFor('three').map((tab) => [tab.key, tab.label, tab.href])).toEqual([
      ['home', 'Home', '/home'],
      ['artists', 'Artists', '/artistes'],
      ['team', 'Team', '/team'],
    ]);
  });

  it('keep the assistant, the rollout chats and Settings as pages after the tabs', () => {
    expect(swipePagesFor('three').map((tab) => tab.key)).toEqual(['home', 'artists', 'team', 'urgans', 'sessions', 'settings']);
    expect(swipePagesFor('three').find((tab) => tab.key === 'urgans')?.label).toBe('Assistant');
  });

  it('know each tab by its address', () => {
    expect(swipeTabForPath('/home', null, 'three')).toBe('home');
    expect(swipeTabForPath('/artistes', null, 'three')).toBe('artists');
    // A rollout still opens over /home, as a pushed page that belongs to Artists.
    expect(swipeTabForPath('/home', '?release=r1', 'three')).toBeNull();
    expect(swipeAreaForPath('/home', '?release=r1', 'three')).toBe('artists');
    expect(swipeTabForPath('/team/', null, 'three')).toBe('team');
    expect(swipeTabForPath('/chappi', null, 'three')).toBe('urgans');
  });

  it('light Artists on catalogue screens and nothing on the assistant pages', () => {
    expect(swipeAreaForPath('/drops/x', null, 'three')).toBe('artists');
    expect(swipeLitTab('home', 'three')).toBe('home');
    expect(swipeLitTab('team', 'three')).toBe('team');
    expect(swipeLitTab('urgans', 'three')).toBeNull();
    expect(swipeLitTab('sessions', 'three')).toBeNull();
    expect(swipeLitTab('settings', 'three')).toBeNull();
  });

  it('never let a finger swipe from Team into the assistant; from the assistant it swipes back', () => {
    expect(fingerReach(0, 'three')).toBe(3);
    expect(fingerReach(2, 'three')).toBe(3);
    expect(fingerReach(3, 'three')).toBe(4);
    expect(fingerReach(5, 'three')).toBe(6);
  });

  it('hold the underline on the tabs and fade it past Team', () => {
    expect(swipeUnderline(1.5, 'three')).toEqual({ tab: 1.5, opacity: 1 });
    expect(swipeUnderline(2, 'three')).toEqual({ tab: 2, opacity: 1 });
    expect(swipeUnderline(3, 'three')).toEqual({ tab: 2, opacity: 0 });
  });

  it('index and title each page', () => {
    expect(swipeTabIndex('team', 'three')).toBe(2);
    expect(swipeTabIndex('urgans', 'three')).toBe(3);
    expect(swipeDocumentTitle('home', 'three')).toBe('Home | Urganize');
    expect(swipeDocumentTitle('artists', 'three')).toBe('Artists | Urganize');
    expect(swipeDocumentTitle('team', 'three')).toBe('Team | Urganize');
    expect(swipeDocumentTitle('urgans', 'three')).toBe('Assistant | Urganize');
  });
});

// Step 2: the chat box on every tab opens the assistant (#1621).
describe('the chat box with three tabs', () => {
  it('opens the assistant when tapped on a tab, and not with two tabs', () => {
    expect(chatBoxOpensAssistant('home', 'three')).toBe(true);
    expect(chatBoxOpensAssistant('artists', 'three')).toBe(true);
    expect(chatBoxOpensAssistant('team', 'three')).toBe(true);
    expect(chatBoxOpensAssistant('urgans', 'three')).toBe(false);
    expect(chatBoxOpensAssistant('artists', 'two')).toBe(false);
  });

  it('asks plainly on the tabs and keeps its own words inside the assistant', () => {
    expect(chatBoxPlaceholder('home', 'three')).toBe('Ask your assistant');
    expect(chatBoxPlaceholder('team', 'three')).toBe('Ask your assistant');
    expect(chatBoxPlaceholder('urgans', 'three')).toBeNull();
    expect(chatBoxPlaceholder('artists', 'two')).toBeNull();
  });

  it('draws the assistant header, not the tabs, on the assistant and rollout chats', () => {
    expect(assistantHeaderFor('urgans', 'three')).toEqual({ title: 'Assistant', back: null });
    expect(assistantHeaderFor('sessions', 'three')).toEqual({ title: 'Drop chats', back: 'urgans' });
    expect(assistantHeaderFor('team', 'three')).toBeNull();
    expect(assistantHeaderFor('settings', 'three')).toBeNull();
    expect(assistantHeaderFor('urgans', 'two')).toBeNull();
  });

  it('closes back to the tab it was opened from, else Home', () => {
    expect(chatCloseTarget('team')).toBe('team');
    expect(chatCloseTarget('artists')).toBe('artists');
    expect(chatCloseTarget('settings')).toBe('home');
    expect(chatCloseTarget(null)).toBe('home');
  });
});

describe('the Artists tab with three tabs (step 5)', () => {
  it('draws no ask card: the box at the bottom does that job', async () => {
    const { artistsTabAsksFirst } = await import('./swipe-nav');
    expect(artistsTabAsksFirst({ layout: 'three', chappiOn: true, artistCount: 3 })).toBe(false);
  });

  it('keeps the ask card in the two-tab layout, as today', async () => {
    const { artistsTabAsksFirst } = await import('./swipe-nav');
    expect(artistsTabAsksFirst({ layout: 'two', chappiOn: true, artistCount: 3 })).toBe(true);
    expect(artistsTabAsksFirst({ layout: 'two', chappiOn: true, artistCount: 0 })).toBe(false);
    expect(artistsTabAsksFirst({ layout: 'two', chappiOn: false, artistCount: 3 })).toBe(false);
  });
});
