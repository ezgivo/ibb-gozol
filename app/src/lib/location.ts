import * as Location from 'expo-location';

import type { Konum } from './api';
import { fullPlaceLabel, placeLabel } from './complaint-text';
import { createLocationCache } from './location-cache';

type Address = Parameters<typeof placeLabel>[0];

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

type Options = {
  /** false: never shows the iOS permission prompt, only checks it. */
  ask?: boolean;
  fixMs?: number;
  geocodeMs?: number;
  label?: (address: Address) => string | null;
};

/** One when-in-use reading with a place name. Never throws: a complaint can go without it (G13). */
export async function readLocation({
  ask = true,
  fixMs = FIX_TIMEOUT_MS,
  geocodeMs = GEOCODE_TIMEOUT_MS,
  label = placeLabel,
}: Options = {}): Promise<LocationResult> {
  try {
    const permission = ask
      ? await Location.requestForegroundPermissionsAsync()
      : await Location.getForegroundPermissionsAsync();
    if (!permission.granted) return { konum: null, denied: true };
    const position = await within(
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      fixMs,
    );
    if (!position) return { konum: null, denied: false };
    const { latitude, longitude, accuracy } = position.coords;
    const places = await within(Location.reverseGeocodeAsync({ latitude, longitude }), geocodeMs);
    return {
      konum: {
        lat: latitude,
        lng: longitude,
        dogruluk_m: accuracy !== null && accuracy >= 0 ? accuracy : null,
        adres: label(places?.[0]),
      },
      denied: false,
    };
  } catch {
    return { konum: null, denied: false };
  }
}

/** The chat's location: read in the background, kept in memory. Never shows a permission prompt. */
export const recentLocation = createLocationCache(
  async () => (await readLocation({ ask: false, label: fullPlaceLabel })).konum,
);

/** A quick position for sorting and Maps links. null when denied or not found in time; never throws. */
export async function readPosition(): Promise<{ lat: number; lng: number } | null> {
  const read = async () => {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return null;
    const position =
      (await Location.getLastKnownPositionAsync({ maxAge: 30_000, requiredAccuracy: 50 })) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return { lat: position.coords.latitude, lng: position.coords.longitude };
  };
  return within(read(), FIX_TIMEOUT_MS);
}
