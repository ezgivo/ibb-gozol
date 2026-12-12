import * as Location from 'expo-location';

import type { Konum } from './api';
import { fullPlaceLabel, placeLabel } from './complaint-text';
import { createLocationCache, LOCATION_CACHE } from './location-cache';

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

// A cold GPS fix can take longer than a button press may wait.
const BACKGROUND_FIX_MS = 15_000;

/** The chat's location: read in the background, kept in memory. Never shows a permission prompt. */
export const recentLocation = createLocationCache(
  async () => (await readLocation({ ask: false, fixMs: BACKGROUND_FIX_MS, label: fullPlaceLabel })).konum,
);

/** At app start, only with permission already given: the last known position, then a fresh one. */
export async function primeLocation(): Promise<void> {
  try {
    if (!(await Location.getForegroundPermissionsAsync()).granted) return;
    const fresh = recentLocation.refresh();
    const known = await Location.getLastKnownPositionAsync({ maxAge: LOCATION_CACHE.summaryMaxAgeMs });
    if (known) {
      const { latitude, longitude, accuracy } = known.coords;
      const places = await within(Location.reverseGeocodeAsync({ latitude, longitude }), GEOCODE_TIMEOUT_MS);
      recentLocation.seed(
        { lat: latitude, lng: longitude, dogruluk_m: accuracy, adres: fullPlaceLabel(places?.[0]) },
        known.timestamp,
      );
    }
    await fresh;
  } catch {
    // Read again when a screen needs it.
  }
}

/** The position for a route summary; asks for permission if it was never asked. */
export async function locationForSummary(): Promise<Konum | null> {
  try {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return null;
  } catch {
    return null;
  }
  return recentLocation.current();
}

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
