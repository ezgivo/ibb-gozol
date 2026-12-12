// İETT on the device (K19): every screen imports from here.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { createIettClient } from './client.ts';
import stops from './stops.json';
import type { StopIndex } from './stops.ts';

const CALLS = 'iett_filo_calls';

export const iett = createIettClient({
  index: stops as unknown as StopIndex,
  store: { get: () => AsyncStorage.getItem(CALLS), set: (value) => AsyncStorage.setItem(CALLS, value) },
});

export type { Alerts, Arrival, DeviceArrivals } from './client.ts';
export { IettError, UNREACHABLE, type IettErrorKind } from './soap.ts';
export type { Stop } from './stops.ts';
export * from './chat.ts';
export { lineCode } from './sentence.ts';
export * from './text.ts';
