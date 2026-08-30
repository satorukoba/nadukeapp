import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@naduke/swipe_tutorial_seen_v1';

export async function hasSeenSwipeTutorial(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(STORAGE_KEY);
    return value === '1';
  } catch {
    return false;
  }
}

export async function markSwipeTutorialSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, '1');
  } catch {
    // non-fatal
  }
}
