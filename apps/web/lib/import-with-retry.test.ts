import { describe, expect, it, vi } from 'vitest';
import { importWithRetry } from './import-with-retry';

const noWait = () => Promise.resolve();

describe('importWithRetry', () => {
  it('returns the module on the first try', async () => {
    const load = vi.fn().mockResolvedValue({ ok: true });
    await expect(importWithRetry(load, { wait: noWait })).resolves.toEqual({ ok: true });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('tries again after a failed load', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('ChunkLoadError')).mockResolvedValue('module');
    await expect(importWithRetry(load, { wait: noWait })).resolves.toBe('module');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('gives up after the retries and throws the last error', async () => {
    const last = new Error('third');
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error('first'))
      .mockRejectedValueOnce(new Error('second'))
      .mockRejectedValueOnce(last);
    await expect(importWithRetry(load, { wait: noWait })).rejects.toBe(last);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('waits a step longer before each retry', async () => {
    const waits: number[] = [];
    const load = vi.fn().mockRejectedValue(new Error('down'));
    await expect(
      importWithRetry(load, { retries: 2, delayMs: 100, wait: async (ms) => void waits.push(ms) })
    ).rejects.toThrow('down');
    expect(waits).toEqual([100, 200]);
  });
});
