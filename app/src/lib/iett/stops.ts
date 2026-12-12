// The bundled stop index (stops.json, built by scripts/build-iett-index.ts). No network. Tested with Node.
import type { Durak } from '../api.ts';

/** stop code -> [name, direction, lat, lng, lines separated by spaces] */
export type StopIndex = Record<string, [string, string, number, number, string]>;

export type Stop = { kod: string; ad: string; yon: string; lat: number; lng: number; hatlar: string[] };

export const NEARBY_M = 500;
export const MAX_DURAK = 3;

export function meters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a));
}

/** Also checks a stop code read from a sign: unknown codes give undefined. */
export function findStop(index: StopIndex, kod: string): Stop | undefined {
  const row = Object.hasOwn(index, kod) ? index[kod] : undefined;
  if (!row) return undefined;
  const [ad, yon, lat, lng, hatlar] = row;
  return { kod, ad, yon, lat, lng, hatlar: hatlar.split(' ') };
}

/** Up to 3 stops within 500 m, closest first. */
export function nearby(index: StopIndex, lat: number, lng: number): Durak[] {
  const found: { kod: string; ad: string; yon: string; mesafe: number }[] = [];
  for (const [kod, [ad, yon, stopLat, stopLng]] of Object.entries(index)) {
    const mesafe = meters(lat, lng, stopLat, stopLng);
    if (mesafe <= NEARBY_M) found.push({ kod, ad, yon, mesafe });
  }
  return found
    .sort((a, b) => a.mesafe - b.mesafe || a.kod.localeCompare(b.kod))
    .slice(0, MAX_DURAK)
    .map(({ mesafe, ...stop }) => ({ ...stop, mesafe_m: Math.round(mesafe) }));
}
