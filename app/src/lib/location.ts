import * as Location from 'expo-location';

import type { Konum } from './api';
import { placeLabel } from './complaint-text';

const FIX_TIMEOUT_MS = 5000;
const GEOCODE_TIMEOUT_MS = 2000;

export type LocationResult = { konum: Konum | null; denied: boolean };

/** The value, or null when the promise fails or takes too long. */
function within<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise
      .then(resolve, () => resolve(null))
      .finally(() => clearTimeout(timer));
  });
}

/** One when-in-use reading with a place name. Never throws: a complaint can go without it (G13). */
export async function readLocation(): Promise<LocationResult> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return { konum: null, denied: true };
    const position = await within(
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      FIX_TIMEOUT_MS,
    );
    if (!position) return { konum: null, denied: false };
    const { latitude, longitude, accuracy } = position.coords;
    const places = await within(Location.reverseGeocodeAsync({ latitude, longitude }), GEOCODE_TIMEOUT_MS);
    return {
      konum: {
        lat: latitude,
        lng: longitude,
        dogruluk_m: accuracy !== null && accuracy >= 0 ? accuracy : null,
        adres: placeLabel(places?.[0]),
      },
      denied: false,
    };
  } catch {
    return { konum: null, denied: false };
  }
}
