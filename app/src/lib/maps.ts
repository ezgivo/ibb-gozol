// Google Maps links (G40): free Maps URLs, no key. No React Native imports: tested with Node.
// https://developers.google.com/maps/documentation/urls/get-started
import { distanceM, type LatLng } from './geo.ts';

/** Closer than this to the start, the route goes straight to the destination. */
export const AT_START_M = 50;

const point = ({ lat, lng }: LatLng) => encodeURIComponent(`${lat},${lng}`);

/** No origin parameter: Maps starts from the phone's current location. */
const directions = (destination: LatLng) =>
  `https://www.google.com/maps/dir/?api=1&destination=${point(destination)}&travelmode=walking`;

/** Walking: current location → route start (waypoint) → destination. */
export function walkingUrl(here: LatLng | null, start: LatLng, end: LatLng): string {
  const url = directions(end);
  if (here && distanceM(here, start) <= AT_START_M) return url;
  return `${url}&waypoints=${point(start)}`;
}

/** Walking from the current location to one place: a tour's stop. */
export function walkToUrl(place: LatLng): string {
  return directions(place);
}
