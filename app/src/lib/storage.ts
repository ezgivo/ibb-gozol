import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseProfile, type ProfileId } from './profile';

const ONBOARDED = 'onboarded';
const VISION_PROFILE = 'vision_profile';
const DEVICE_ID = 'device_id';

export async function isOnboarded(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ONBOARDED)) === '1';
  } catch {
    return false;
  }
}

export async function setOnboarded(): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDED, '1');
  } catch {
    // Not critical: the permissions screen is shown again next time.
  }
}

/** The vision profile stays on the device; only /assist calls send it. */
export async function getProfile(): Promise<ProfileId[]> {
  try {
    return parseProfile(await AsyncStorage.getItem(VISION_PROFILE));
  } catch {
    return [];
  }
}

export async function setProfile(ids: ProfileId[]): Promise<void> {
  try {
    await AsyncStorage.setItem(VISION_PROFILE, ids.join(','));
  } catch {
    // Not critical: the assistant answers without a profile too.
  }
}

let deviceId: Promise<string> | undefined;

async function loadDeviceId(): Promise<string> {
  const fresh = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  try {
    const saved = await AsyncStorage.getItem(DEVICE_ID);
    if (saved) return saved;
    await AsyncStorage.setItem(DEVICE_ID, fresh);
  } catch {
    // Not saved: this run's complaints can still be asked about until the app closes.
  }
  return fresh;
}

/** Random id of this installation (G31): no personal data, only to find its own complaints. */
export function getDeviceId(): Promise<string> {
  return (deviceId ??= loadDeviceId());
}
