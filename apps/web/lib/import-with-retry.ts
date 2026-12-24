// Load a lazy chunk, trying again when the network drops it (#1731).
//
// On a slow or patchy phone connection a lazily loaded file can fail to
// arrive. Without a retry the screen that needed it never opens, and an
// uncaught failure can take the app down to the error page. Two more tries
// with a short, growing wait cover a dropped request; after that the caller
// gets the error and shows its own Try again.

export type ImportWithRetryOptions = {
  /** Tries after the first one. */
  retries?: number;
  /** Wait before the first retry; each later retry waits a step longer. */
  delayMs?: number;
  /** Injected so tests do not sleep. */
  wait?: (ms: number) => Promise<void>;
};

const defaultWait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function importWithRetry<T>(
  load: () => Promise<T>,
  { retries = 2, delayMs = 800, wait = defaultWait }: ImportWithRetryOptions = {}
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await load();
    } catch (error) {
      lastError = error;
      if (attempt < retries) await wait(delayMs * (attempt + 1));
    }
  }
  throw lastError;
}
