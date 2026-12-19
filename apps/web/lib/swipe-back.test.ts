import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { swipeBackFor, swipeBackTarget } from './swipe-nav';
import { withoutViewer } from './directory-search';

describe('swipe back arrow', () => {
  it('opts in only the pages with no back of their own', () => {
    for (const path of ['/plug', '/relationships', '/opportunities', '/press-kits/']) {
      expect(swipeBackFor(path)).toEqual({ href: '/home' });
    }
    // Pages that already carry a back, tabs, and unknown paths get none.
    for (const path of ['/funds', '/notes', '/relationships/p1', '/artistes', '/home', null]) {
      expect(swipeBackFor(path as string | null)).toBeNull();
    }
  });

  it('goes to the earlier in-app page, else Home, and never off the app or to itself', () => {
    expect(swipeBackTarget('/artistes', '/plug', '/home')).toBe('/artistes');
    expect(swipeBackTarget(null, '/plug', '/home')).toBe('/home');
    expect(swipeBackTarget('/login', '/plug', '/home')).toBe('/home');
    expect(swipeBackTarget('/plug?role=x', '/plug', '/home')).toBe('/home');
  });

  it('the top bar draws it on pushed pages only', () => {
    const src = readFileSync('components/shell/swipe/SwipeTopBar.tsx', 'utf8');
    // The rule: no arrow while the pager is up. The tab layout may follow the path (#1621).
    expect(src).toMatch(/pagerActive \? null : swipeBackFor\(pathname[,)]/);
    expect(src).toContain('h-11');
  });
});

describe('Directory hides your own row', () => {
  const people = [{ userId: 'me', displayName: 'Me' }, { userId: 'a', displayName: 'Ada' }];

  it('drops the reader and keeps everyone else; no reader keeps all', () => {
    expect(withoutViewer(people, 'me').map((p) => p.userId)).toEqual(['a']);
    expect(withoutViewer(people, null)).toHaveLength(2);
  });

  it('the page filters people and both shelves through it', () => {
    const src = readFileSync('app/(workspace)/plug/DirectoryPageClient.tsx', 'utf8');
    expect(src).toContain('withoutViewer(allPeople, viewerId)');
    expect(src).toContain('withoutViewer(allShelves.featured, viewerId)');
    expect(src).toContain('withoutViewer(allShelves.onTheRise, viewerId)');
  });
});
