import AsyncStorage from '@react-native-async-storage/async-storage';

const ONBOARDED = 'onboarded';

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
