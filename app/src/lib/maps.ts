// Google Maps links (G40): free Maps URLs, no key. No React Native imports: tested with Node.
// https://developers.google.com/maps/documentation/urls/get-started
import { distanceM, type LatLng } from './geo.ts';

/** Closer than this to the start, the route goes straight to the destination. */
export const AT_START_M = 50;

const point = ({ lat, lng }: LatLng) => encodeURIComponent(`${lat},${lng}`);

/** No origin parameter: Maps starts from the phone's current location. */
const directions = (destination: LatLng, mode: 'walking' | 'transit') =>
  `https://www.google.com/maps/dir/?api=1&destination=${point(destination)}&travelmode=${mode}`;

/** Walking: current location → route start (waypoint) → destination. */
export function walkingUrl(here: LatLng | null, start: LatLng, end: LatLng): string {
  const url = directions(end, 'walking');
  if (here && distanceM(here, start) <= AT_START_M) return url;
  return `${url}&waypoints=${point(start)}`;
}

/** Walking from the current location to one place: a tour's meeting point. */
export function walkToUrl(place: LatLng): string {
  return directions(place, 'walking');
}

/** By public transport to the route start. */
export function transitUrl(start: LatLng): string {
  return directions(start, 'transit');
}
