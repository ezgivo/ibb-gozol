// The last location reading, so a chat turn does not wait for GPS (G38). No React Native imports: tested with Node.
import type { Konum } from './api.ts';

export const LOCATION_CACHE = {
  /** A reading is used for this long. */
  maxAgeMs: 120_000,
  /** Worse than this is not good enough to say where the user is. */
  maxAccuracyM: 100,
  /** A position question waits at most this long for a new reading. */
  waitMs: 3000,
};

export function createLocationCache(read: () => Promise<Konum | null>, waitMs = LOCATION_CACHE.waitMs) {
  let last: { konum: Konum; at: number } | null = null;
  let pending: Promise<Konum | null> | undefined;

  const recent = (): Konum | null => (last && Date.now() - last.at <= LOCATION_CACHE.maxAgeMs ? last.konum : null);

  /** Reads in the background; calls during a running read share it. */
  const refresh = (): Promise<Konum | null> =>
    (pending ??= read()
      .then((konum) => {
        if (konum) last = { konum, at: Date.now() };
        return konum;
      })
      .catch(() => null)
      .finally(() => {
        pending = undefined;
      }));

  /**
   * `position`: the question is about where the user is (nearby stop, route start), so an old or
   * inaccurate reading is read again. Other questions never wait.
   */
  async function locate(position: boolean): Promise<Konum | null> {
    const cached = recent();
    if (!position) {
      if (!cached) refresh();
      return cached;
    }
    if (cached && cached.dogruluk_m !== null && cached.dogruluk_m <= LOCATION_CACHE.maxAccuracyM) return cached;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const konum = await Promise.race([
      refresh(),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), waitMs);
      }),
    ]);
    clearTimeout(timer);
    return konum ?? recent();
  }

  return { refresh, locate };
}
