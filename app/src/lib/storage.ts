import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseProfile, type ProfileId } from './profile';

const ONBOARDED = 'onboarded';
const VISION_PROFILE = 'vision_profile';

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
