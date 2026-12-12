// What the route screen says (G33, G34). No React Native imports: tested with Node.
import type { Route } from './api.ts';
import { bearingDeg, clockDirection, distanceM, type LatLng } from './geo.ts';

export const ARRIVE_M = 25;
/** A new distance announcement needs this much movement, another direction, or this much time. */
const MOVED_M = 10;
const REPEAT_MS = 20_000;

export type RoutePoint = LatLng & {
  ad: string;
  /** Shown on screen and read by "Rotayı dinle". */
  metin: string;
  /** Walking: read when this point becomes the target. */
  yolda: string | null;
  /** Walking: read once on arrival. */
  varinca: string;
};

const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

export function routePoints(route: Route): RoutePoint[] {
  if (route.tur === 'gezi') {
    return route.duraklar.map(({ ad, lat, lng, tanitim }) => ({
      ad,
      lat,
      lng,
      metin: tanitim,
      yolda: null,
      varinca: `${ad}. ${tanitim}`,
    }));
  }
  return route.adimlar.map(({ tarif, mesafe_m, notlar, lat, lng }, index) => {
    const ad = `${index + 1}. adım`;
    const metin = [`Yaklaşık ${mesafe_m} metre. ${tarif}`, ...notlar.map(sentence)].join(' ');
    const end = index === route.adimlar.length - 1 ? ' Rota bitti.' : '';
    return { ad, lat, lng, metin, yolda: `${ad}. ${metin}`, varinca: `${ad} tamam.${end}` };
  });
}

export type Sighting = { metres: number; clock: number | null };

/** Distance to the target, and its clock direction when the compass gives a heading. */
export function sighting(from: LatLng, target: LatLng, heading: number | null): Sighting {
  const metres = distanceM(from, target);
  return {
    metres: Math.max(5, Math.round(metres / 5) * 5),
    clock: heading === null ? null : clockDirection(bearingDeg(from, target), heading),
  };
}

/** "Ayasofya, 120 metre, saat 2 yönünde" */
export function sightingText(ad: string, { metres, clock }: Sighting): string {
  const direction = clock === null ? '' : `, saat ${clock} yönünde`;
  return `${ad}, ${metres} metre${direction}`;
}

export function worthSaying(last: (Sighting & { at: number }) | null, next: Sighting, now: number): boolean {
  if (!last) return true;
  if (Math.abs(next.metres - last.metres) >= MOVED_M || now - last.at >= REPEAT_MS) return true;
  if (next.clock === null || last.clock === null) return false;
  const turned = Math.abs(next.clock - last.clock);
  // One hour of jitter is compass noise.
  return Math.min(turned, 12 - turned) >= 2;
}
