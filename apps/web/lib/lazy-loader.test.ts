import { describe, expect, it, vi } from 'vitest';
import { createLazyLoader } from './lazy-loader';

describe('createLazyLoader', () => {
  it('fetches once, shares a fetch in flight, and keeps the code', async () => {
    const fetchCode = vi.fn().mockResolvedValue('screen');
    const loader = createLazyLoader(fetchCode);
    expect(loader.ready()).toBeNull();
    expect(await Promise.all([loader.load(), loader.load()])).toEqual(['screen', 'screen']);
    expect(await loader.load()).toBe('screen');
    expect(loader.ready()).toBe('screen');
    expect(fetchCode).toHaveBeenCalledTimes(1);
  });

  it('tells a later caller about a failed fetch, and is never ready', async () => {
    const loader = createLazyLoader(vi.fn().mockRejectedValue(new Error('ChunkLoadError')));
    await expect(loader.load()).rejects.toThrow('ChunkLoadError');
    await expect(loader.load()).rejects.toThrow('ChunkLoadError');
    expect(loader.ready()).toBeNull();
  });
});
