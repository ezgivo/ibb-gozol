// The one İETT client of the app (G37): stops from the bundled index, arrivals computed from live vehicle
// positions (İETT documents no arrival-time service, see docs/IETT-KAYNAK.md). Tested with Node.
import type { Arrivals, Durak, Varis } from '../api.ts';
import { Budget, Cache, type Store } from './cache.ts';
import { arrivalsSentence, lineAlerts, lineCode, type Announcement } from './sentence.ts';
import { DETAY, DUYURU, FILO, IettError, soap, soapJson, tableRows, type SoapOptions } from './soap.ts';
import { findStop, nearby, type Stop, type StopIndex } from './stops.ts';

// Measured on 12 Dec 2026 on one line (500T): a rough figure, so every computed time says "yaklaşık".
export const MINUTES_PER_STOP = 1.9;
const MAX_POSITION_AGE_MS = 3 * 60_000;
const MAX_PER_LINE = 3;
const MAX_ARRIVALS = 5;
const MAX_WARNINGS = 5;
export const MAX_NEW_LINES = 15; // One question asks at most this many new lines; big stops have 70.
const PARALLEL = 8;
const DETAIL_TTL_MS = 24 * 3_600_000;
const VEHICLE_TTL_MS = 60_000;
const ANNOUNCEMENT_TTL_MS = 5 * 60_000;

export type Arrival = Varis & { yaklasik: boolean };
export type DeviceArrivals = Omit<Arrivals, 'varislar'> & { varislar: Arrival[] };
export type Alerts = { hat: string; uyarilar: string[]; duyurular: { tip: 'iptal' | 'guzergah'; mesaj: string }[] };

type Vehicle = { guzergahkodu?: string; yakinDurakKodu?: string; son_konum_zamani?: string; yon?: string };
/** direction (G/D) -> [order, stop code] */
type LineStops = Map<string, [number, string][]>;

export type ClientOptions = SoapOptions & { index: StopIndex; store?: Store; now?: () => number };

function isStale(vehicle: Vehicle, now: number): boolean {
  // Istanbul local time, "2026-12-12 16:50:51".
  const seen = Date.parse(`${(vehicle.son_konum_zamani ?? '').replace(' ', 'T')}+03:00`);
  return !(now - seen <= MAX_POSITION_AGE_MS);
}

/** Stops between the vehicle and `durak` when it is still behind it, else undefined. */
function stopsAway(vehicle: Vehicle, directions: LineStops, durak: string): number | undefined {
  const sequence = directions.get(vehicle.guzergahkodu?.split('_')[1] ?? ''); // "500T_D_D0" -> "D"
  if (!sequence) return undefined;
  let gap: number | undefined;
  for (const [target, code] of sequence) {
    if (code !== durak) continue;
    for (const [order, near] of sequence) {
      if (near === vehicle.yakinDurakKodu && order < target) gap = Math.min(gap ?? Infinity, target - order);
    }
  }
  return gap;
}

export function createIettClient({ index, store, now = Date.now, ...options }: ClientOptions) {
  const cache = new Cache(now);
  const budget = new Budget(now, store);
  const asked = new Map<string, number>(); // line -> when last asked, so that all lines get a turn
  const known = new Map<string, { at: number; vehicles: Vehicle[] }>(); // last successful answers
  let sizes: Map<string, number> | undefined;

  /** "Busiest" without a timetable: the lines serving the most stops are the long, frequent ones. */
  function size(hat: string): number {
    if (!sizes) {
      sizes = new Map();
      for (const row of Object.values(index)) {
        for (const line of row[4].split(' ')) sizes.set(line, (sizes.get(line) ?? 0) + 1);
      }
    }
    return sizes.get(hat) ?? 0;
  }

  function lineStops(hat: string): Promise<LineStops> {
    return cache.get(`detail:${hat}`, DETAIL_TTL_MS, async () => {
      const directions: LineStops = new Map();
      for (const row of tableRows(await soap(DETAY, 'DurakDetay_GYY', { hat_kodu: hat }, options))) {
        if (!directions.has(row.YON)) directions.set(row.YON, []);
        directions.get(row.YON)!.push([Number(row.SIRANO), row.DURAKKODU]);
      }
      return directions;
    });
  }

  function vehicles(hat: string): Promise<Vehicle[]> {
    return cache.get(`vehicles:${hat}`, VEHICLE_TTL_MS, async () => {
      await budget.take();
      const found = await soapJson<Vehicle>(FILO, 'GetHatOtoKonum_json', { HatKodu: hat }, options);
      known.set(hat, { at: now(), vehicles: found });
      return found;
    });
  }

  /** ask=false: no new request, the last known positions with the passed time taken off. */
  async function lineArrivals(hat: string, durak: string, ask: boolean): Promise<Arrival[]> {
    if (!ask && !known.has(hat)) return [];
    const directions = await lineStops(hat);
    if (![...directions.values()].some((sequence) => sequence.some(([, code]) => code === durak))) return [];
    const list = ask ? await vehicles(hat) : known.get(hat)!.vehicles;
    const elapsed = ask ? 0 : (now() - known.get(hat)!.at) / 60_000;
    const found: Arrival[] = [];
    for (const vehicle of list) {
      const gap = isStale(vehicle, now()) ? undefined : stopsAway(vehicle, directions, durak);
      if (gap === undefined || gap * MINUTES_PER_STOP <= elapsed) continue;
      const dakika = Math.max(1, Math.round(gap * MINUTES_PER_STOP - elapsed));
      found.push({ hat, dakika, yon: (vehicle.yon ?? '').trim(), yaklasik: true });
    }
    return found.sort((a, b) => a.dakika - b.dakika).slice(0, MAX_PER_LINE);
  }

  function announcements(): Promise<Announcement[]> {
    return cache.get('announcements', ANNOUNCEMENT_TTL_MS, () =>
      soapJson<Announcement>(DUYURU, 'GetDuyurular_json', {}, options),
    );
  }

  /** Buses coming to a stop. Null for an unknown stop. With `hat`, only that line is asked. */
  async function arrivals(durak: string, hat?: string): Promise<DeviceArrivals | null> {
    const stop = findStop(index, durak);
    if (!stop) return null;
    let lines = stop.hatlar;
    if (hat) {
      const wanted = lineCode(hat);
      if (!lines.includes(wanted)) {
        const cumle = `${wanted} hattı bu duraktan geçmiyor.`;
        return { durak, varislar: [], uyarilar: [], cumle, eksik: false };
      }
      lines = [wanted];
    }

    const cached = lines.filter((line) => cache.fresh(`vehicles:${line}`));
    // Longest not asked first; among those, the busiest.
    const fresh = lines
      .filter((line) => !cached.includes(line))
      .sort((a, b) => (asked.get(a) ?? 0) - (asked.get(b) ?? 0) || size(b) - size(a));
    const asking = fresh.slice(0, MAX_NEW_LINES);
    const later = fresh.slice(MAX_NEW_LINES);
    for (const line of asking) asked.set(line, now());

    const errors: IettError[] = [];
    const found: Arrival[] = [];
    const run = async (line: string, ask: boolean) => {
      try {
        found.push(...(await lineArrivals(line, durak, ask)));
      } catch (error) {
        errors.push(error instanceof IettError ? error : new IettError('iett'));
      }
    };
    const queue = [...cached, ...asking];
    const total = queue.length;
    const warnings = announcements().catch((error: unknown) => {
      errors.push(error instanceof IettError ? error : new IettError('iett'));
      return null;
    });
    await Promise.all(
      Array.from({ length: PARALLEL }, async () => {
        for (let line = queue.shift(); line; line = queue.shift()) await run(line, true);
      }),
    );
    for (const line of later) await run(line, false);
    const items = await warnings;
    // Every line failed and nothing is known: say so instead of "no bus".
    const lineErrors = errors.length - (items ? 0 : 1);
    if (total && lineErrors >= total && !found.length) throw errors.at(-1);

    const varislar = found.sort((a, b) => a.dakika - b.dakika || a.hat.localeCompare(b.hat)).slice(0, MAX_ARRIVALS);
    const ordered = [...new Set([...varislar.map((a) => a.hat), ...lines])];
    const uyarilar = ordered.flatMap((line) => lineAlerts(line, items ?? [], now())).slice(0, MAX_WARNINGS);
    return {
      durak,
      varislar,
      uyarilar,
      cumle: arrivalsSentence(varislar, uyarilar),
      eksik: errors.length > 0 || later.length > 0,
    };
  }

  async function alerts(hat: string): Promise<Alerts> {
    const code = lineCode(hat);
    const items = await announcements();
    return {
      hat: code,
      uyarilar: lineAlerts(code, items, now()),
      duyurular: items
        .filter((a) => (a.HATKODU ?? '').trim() === code)
        .map((a) => ({
          tip: a.TIP === 'Sefer' ? 'iptal' : 'guzergah',
          mesaj: (a.MESAJ ?? '').split(/\s+/).filter(Boolean).join(' '),
        })),
    };
  }

  return {
    nearby: (lat: number, lng: number): Durak[] => nearby(index, lat, lng),
    stop: (kod: string): Stop | undefined => findStop(index, kod),
    hasLine: (hat: string): boolean => size(lineCode(hat)) > 0,
    arrivals,
    alerts,
  };
}
