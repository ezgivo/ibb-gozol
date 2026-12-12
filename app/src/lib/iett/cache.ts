// 60 s cache with request merging, and the hourly budget of the vehicle service. Tested with Node.
import { IettError } from './soap.ts';

export const RETRY_AFTER_MS = 30_000; // A failed call is not repeated for this long.

type Entry = { expires: number; value: Promise<unknown> };

export class Cache {
  private items = new Map<string, Entry>();
  private now: () => number;

  constructor(now: () => number) {
    this.now = now;
  }

  fresh(key: string): boolean {
    const item = this.items.get(key);
    return item !== undefined && item.expires > this.now();
  }

  /** Callers asking while `load` is running get the same promise. */
  get<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
    if (this.fresh(key)) return this.items.get(key)!.value as Promise<T>;
    const item: Entry = { expires: Infinity, value: Promise.resolve() };
    const value = load().then(
      (result) => {
        item.expires = this.now() + ttlMs;
        return result;
      },
      (error: unknown) => {
        // Without a connection nothing reached İETT: the next question may try again at once.
        const retry = error instanceof IettError && error.kind === 'network' ? 0 : RETRY_AFTER_MS;
        item.expires = this.now() + retry;
        throw error;
      },
    );
    item.value = value;
    this.items.set(key, item);
    return value;
  }
}

/** Where the call times are kept across app restarts. */
export type Store = { get(): Promise<string | null>; set(value: string): Promise<void> };

// The vehicle service allows 100 requests an hour; some are left over.
export const FILO_LIMIT = 80;
export const FILO_WINDOW_MS = 3_600_000;

export class Budget {
  private now: () => number;
  private store?: Store;
  private calls: number[] = [];
  private loaded: Promise<void> | undefined;

  constructor(now: () => number, store?: Store) {
    this.now = now;
    this.store = store;
  }

  private async load(): Promise<void> {
    try {
      const saved: unknown = JSON.parse((await this.store?.get()) ?? '[]');
      if (Array.isArray(saved)) this.calls = saved.filter((t): t is number => typeof t === 'number');
    } catch {
      // Unreadable: start empty.
    }
  }

  /** Counts one request, or throws when the hour's requests are used up. */
  async take(): Promise<void> {
    await (this.loaded ??= this.load());
    const now = this.now();
    this.calls = this.calls.filter((t) => t > now - FILO_WINDOW_MS);
    if (this.calls.length >= FILO_LIMIT) throw new IettError('limit');
    this.calls.push(now);
    try {
      await this.store?.set(JSON.stringify(this.calls));
    } catch {
      // Not saved: the count is still right until the app closes.
    }
  }
}
