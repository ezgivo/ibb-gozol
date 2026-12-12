// Distance and clock direction for "Yürüyerek" (G33). No React Native imports: tested with Node.

export type LatLng = { lat: number; lng: number };

const EARTH_RADIUS_M = 6_371_008.8;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** Great-circle distance in metres. */
export function distanceM(a: LatLng, b: LatLng): number {
  const half =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(half));
}

/** Bearing from `a` to `b` in degrees clockwise from north, 0–360. */
export function bearingDeg(a: LatLng, b: LatLng): number {
  const lngDiff = rad(b.lng - a.lng);
  const y = Math.sin(lngDiff) * Math.cos(rad(b.lat));
  const x =
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(lngDiff);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Where `bearing` lies for someone facing `heading`: 12 is straight ahead, 3 is right. */
export function clockDirection(bearing: number, heading: number): number {
  const relative = (((bearing - heading) % 360) + 360) % 360;
  return Math.round(relative / 30) % 12 || 12;
}
