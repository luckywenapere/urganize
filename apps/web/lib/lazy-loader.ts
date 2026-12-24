// A screen's code, fetched once and kept (#1786), and readable without waiting
// once it is here. No retries: after a failed download the bundler answers every
// later ask for the same file with the same failure, without going back to the
// network (measured on a production build, 24 Dec 2026). Only a reload helps.

export type LazyLoader<T> = {
  /** The code, if it is already here. */
  ready: () => T | null;
  /** Fetches it. Every caller shares the one fetch. */
  load: () => Promise<T>;
};

export function createLazyLoader<T>(fetchCode: () => Promise<T>): LazyLoader<T> {
  let loaded: T | null = null;
  let pending: Promise<T> | null = null;
  return {
    ready: () => loaded,
    load: () => (pending ??= fetchCode().then((code) => (loaded = code))),
  };
}
