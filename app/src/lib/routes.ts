// What the accessible route screens say (G40). No React Native imports: tested with Node.
import type { AccessibleRoute, Route } from './api.ts';
import { distanceM, type LatLng } from './geo.ts';
import { AT_START_M } from './maps.ts';

const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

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
