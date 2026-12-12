// What the route screens say (G33, G40). No React Native imports: tested with Node.
import type { AccessibleRoute, Route, TourRoute } from './api.ts';
import { bearingDeg, clockDirection, distanceM, type LatLng } from './geo.ts';
import { AT_START_M } from './maps.ts';

const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

export const ARRIVE_M = 25;
/** A new distance announcement needs this much movement, another direction, or this much time. */
const MOVED_M = 10;
const REPEAT_MS = 20_000;

export type RoutePoint = LatLng & {
  ad: string;
  /** Shown on screen and read by "Rotayı dinle". */
  metin: string;
  /** Walking: read once on arrival. */
  varinca: string;
};

export function routePoints(route: TourRoute): RoutePoint[] {
  return route.duraklar.map(({ ad, lat, lng, tanitim }) => ({
    ad,
    lat,
    lng,
    metin: tanitim,
    varinca: `${ad}. ${tanitim}`,
  }));
}

/** Accessible routes, nearest start first; without a position the given order and no distances. */
export function sortByDistance(
  list: Route[],
  here: LatLng | null,
): { route: AccessibleRoute; metres: number | null }[] {
  // An older server sends accessible routes without a destination: they cannot be opened.
  const rows = list
    .filter((route): route is AccessibleRoute => route.tur === 'engelsiz' && !!route.varis)
    .map((route) => ({ route, metres: here ? distanceM(here, route.baslangic) : null }));
  return here ? rows.sort((a, b) => a.metres! - b.metres!) : rows;
}

/** Straight-line distance, never a walking time: "kuş uçuşu yaklaşık 300 metre". */
export function distanceText(metres: number): string {
  const rounded = Math.max(10, Math.round(metres / 10) * 10);
  const size =
    rounded < 1000 ? `${rounded} metre` : `${(metres / 1000).toFixed(1).replace('.', ',')} kilometre`;
  return `kuş uçuşu yaklaşık ${size}`;
}

export const UNVERIFIED = 'Erişilebilirlik bilgisi henüz doğrulanmadı.';

/** Walking time and site notes are said only for a route verified on site. */
export function verifiedDetails({ dogrulandi, yuruyus_dk, notlar }: AccessibleRoute): string {
  if (!dogrulandi) return UNVERIFIED;
  const walk = yuruyus_dk ? [`Yürüme süresi yaklaşık ${yuruyus_dk} dakika`] : [];
  return [...walk, ...notlar].map(sentence).join(' ');
}

/** The short spoken summary of an accessible route. */
export function routeSummary(route: AccessibleRoute, here: LatLng | null, adres: string | null): string {
  const metres = here && distanceM(here, route.baslangic);
  const where = here ? (adres ? `Şu an ${adres} civarındasın` : 'Adresini bulamadım') : 'Konumunu alamıyorum';
  const away =
    metres === null
      ? ''
      : metres <= AT_START_M
        ? 'Başlangıç noktasındasın'
        : `Başlangıca ${distanceText(metres)}`;
  return [where, `Başlangıç: ${route.baslangic.ad}`, `Hedef: ${route.varis.ad}`, away, verifiedDetails(route)]
    .filter(Boolean)
    .map(sentence)
    .join(' ');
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
