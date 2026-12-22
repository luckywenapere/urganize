/**
 * Copy text that is still being fetched (#1614). iPhone Safari lets a page
 * write to the clipboard only during the tap itself, so awaiting a network
 * call first and then calling writeText is refused. Handing Safari a
 * ClipboardItem whose content is a promise starts the write inside the tap,
 * and the text fills in when the fetch is done. Where ClipboardItem is
 * missing, the plain writeText after the fetch is the fallback.
 *
 * Call it synchronously in the tap handler, before any await.
 */

export type ClipboardHost = {
  ClipboardItem?: new (items: Record<string, Promise<Blob>>) => unknown;
  clipboard: {
    write?: (items: unknown[]) => Promise<void>;
    writeText: (text: string) => Promise<void>;
  };
};

function browserHost(): ClipboardHost {
  return {
    ClipboardItem: typeof ClipboardItem === 'undefined' ? undefined : (ClipboardItem as unknown as ClipboardHost['ClipboardItem']),
    clipboard: navigator.clipboard as unknown as ClipboardHost['clipboard'],
  };
}

export async function copyWhenReady(text: Promise<string>, host: ClipboardHost = browserHost()): Promise<void> {
  // The text's own failure is the one to show, not the clipboard's.
  const settled = text.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error })
  );
  const Item = host.ClipboardItem;
  if (Item && host.clipboard.write) {
    const blob = text.then((value) => new Blob([value], { type: 'text/plain' }));
    blob.catch(() => {});
    const writing = host.clipboard.write([new Item({ 'text/plain': blob })]);
    const result = await settled;
    if (!result.ok) {
      writing.catch(() => {});
      throw result.error;
    }
    await writing;
    return;
  }
  const result = await settled;
  if (!result.ok) throw result.error;
  await host.clipboard.writeText(result.value);
}
