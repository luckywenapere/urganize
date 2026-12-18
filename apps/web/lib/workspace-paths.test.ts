import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SIGNED_IN_ONLY_PATHS } from './cold-load';
import { WORKSPACE_SEGMENTS, isWorkspacePath } from './workspace-paths';

describe('isWorkspacePath', () => {
  it('is true on every workspace page and under it', () => {
    for (const name of WORKSPACE_SEGMENTS) {
      expect(isWorkspacePath(`/${name}`), name).toBe(true);
      expect(isWorkspacePath(`/${name}/x?y=1`), name).toBe(true);
    }
    expect(isWorkspacePath('/home?release=abc&scene=song')).toBe(true);
  });

  it('is false on public pages, the site and lookalikes', () => {
    for (const path of ['/', '/login', '/signup', '/settings', '/k/abc', '/p/tobi', '/pitch/x', '/epk/t', '/pricing', '/homes', '/team-up', '/dashboard', '']) {
      expect(isWorkspacePath(path), path).toBe(false);
    }
    expect(isWorkspacePath(null)).toBe(false);
  });
});

describe('the copies of the list', () => {
  it('the service worker names the same pages', () => {
    const source = readFileSync(join(process.cwd(), 'public', 'sw-offline.js'), 'utf8');
    const match = /const WORKSPACE_SEGMENTS = \[([^\]]+)\]/.exec(source);
    expect(match).not.toBeNull();
    const names = match![1].split(',').map((part) => part.trim().replace(/'/g, ''));
    expect(names).toEqual([...WORKSPACE_SEGMENTS]);
  });

  it('the cold-load guard covers every workspace page and settings', () => {
    const guard = new RegExp(SIGNED_IN_ONLY_PATHS);
    for (const name of [...WORKSPACE_SEGMENTS, 'settings']) expect(guard.test(`/${name}`), name).toBe(true);
    for (const path of ['/', '/login', '/signup', '/k/abc', '/pricing']) expect(guard.test(path), path).toBe(false);
  });
});
