import { describe, expect, it, vi } from 'vitest';
import { copyWhenReady, type ClipboardHost } from './copy-when-ready';

class FakeItem {
  constructor(public items: Record<string, Promise<Blob>>) {}
}

function host(over: Partial<ClipboardHost> = {}): ClipboardHost & { written: string[] } {
  const written: string[] = [];
  return {
    written,
    ClipboardItem: FakeItem as unknown as ClipboardHost['ClipboardItem'],
    clipboard: {
      write: vi.fn(async (items: unknown[]) => {
        const blob = await (items[0] as FakeItem).items['text/plain'];
        written.push(await blob.text());
      }),
      writeText: vi.fn(async (text: string) => {
        written.push(text);
      }),
    },
    ...over,
  };
}

describe('copyWhenReady', () => {
  it('starts the clipboard write inside the tap, before the text is ready', async () => {
    const h = host();
    let resolve: (value: string) => void = () => {};
    const text = new Promise<string>((done) => (resolve = done));
    const copying = copyWhenReady(text, h);
    // Called at once, with nothing awaited first: Safari's rule for the tap.
    expect(h.clipboard.write).toHaveBeenCalledTimes(1);
    resolve('https://urganize.co/join/abc');
    await copying;
    expect(h.written).toEqual(['https://urganize.co/join/abc']);
    expect(h.clipboard.writeText).not.toHaveBeenCalled();
  });

  it('falls back to writeText where ClipboardItem is missing', async () => {
    const h = host({ ClipboardItem: undefined });
    await copyWhenReady(Promise.resolve('link'), h);
    expect(h.written).toEqual(['link']);
  });

  it('fails with the reason the text could not be made', async () => {
    const h = host();
    await expect(copyWhenReady(Promise.reject(new Error('Could not make a link.')), h)).rejects.toThrow('Could not make a link.');
    expect(h.written).toEqual([]);
  });

  it('fails when the clipboard refuses', async () => {
    const h = host({ ClipboardItem: undefined });
    h.clipboard.writeText = vi.fn(async () => {
      throw new Error('NotAllowedError');
    });
    await expect(copyWhenReady(Promise.resolve('link'), h)).rejects.toThrow('NotAllowedError');
  });
});
