import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import { NamePreferences } from './types';

const GUEST_MODE_KEY = '@naduke/guest_mode_v1';
const GUEST_PROFILE_KEY = '@naduke/guest_profile_v1';
const GUEST_SWIPES_KEY = '@naduke/guest_swipes_v1';
const GUEST_ID_KEY = '@naduke/guest_id_v1';

export type GuestSwipe = {
  name_id: string;
  liked: boolean;
  created_at: string;
};

export type GuestProfile = NamePreferences & {
  display_name?: string;
};

export async function isGuestModeEnabled(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(GUEST_MODE_KEY)) === '1';
  } catch {
    return false;
  }
}

async function ensureGuestId(): Promise<string> {
  const existing = await AsyncStorage.getItem(GUEST_ID_KEY);
  if (existing) return existing;

  const guestId = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  await AsyncStorage.setItem(GUEST_ID_KEY, guestId);
  return guestId;
}

export async function getGuestId(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(GUEST_ID_KEY);
  } catch {
    return null;
  }
}

export async function enableGuestMode(): Promise<string> {
  const guestId = await ensureGuestId();
  await AsyncStorage.setItem(GUEST_MODE_KEY, '1');
  return guestId;
}

export async function disableGuestMode(): Promise<void> {
  await AsyncStorage.multiRemove([
    GUEST_MODE_KEY,
    GUEST_PROFILE_KEY,
    GUEST_SWIPES_KEY,
    GUEST_ID_KEY,
  ]);
}

export async function getGuestProfile(): Promise<GuestProfile | null> {
  try {
    const raw = await AsyncStorage.getItem(GUEST_PROFILE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as GuestProfile;
  } catch {
    return null;
  }
}

export async function saveGuestProfile(profile: GuestProfile): Promise<void> {
  await AsyncStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(profile));
}

export async function getGuestSwipes(): Promise<GuestSwipe[]> {
  try {
    const raw = await AsyncStorage.getItem(GUEST_SWIPES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as GuestSwipe[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeGuestSwipes(swipes: GuestSwipe[]): Promise<void> {
  await AsyncStorage.setItem(GUEST_SWIPES_KEY, JSON.stringify(swipes));
}

export async function countGuestSwipes(): Promise<number> {
  const swipes = await getGuestSwipes();
  return swipes.length;
}

export async function upsertGuestSwipe(nameId: string, liked: boolean): Promise<void> {
  const swipes = await getGuestSwipes();
  const now = new Date().toISOString();
  const index = swipes.findIndex((s) => s.name_id === nameId);

  if (index >= 0) {
    swipes[index] = { ...swipes[index], liked, created_at: now };
  } else {
    swipes.push({ name_id: nameId, liked, created_at: now });
  }

  await writeGuestSwipes(swipes);
}

export async function updateGuestSwipe(nameId: string, liked: boolean): Promise<void> {
  await upsertGuestSwipe(nameId, liked);
}

export async function deleteAllGuestSwipes(): Promise<void> {
  await AsyncStorage.removeItem(GUEST_SWIPES_KEY);
}

/** After signup/login, copy guest prefs + swipes to Supabase. */
export async function migrateGuestDataToUser(userId: string): Promise<void> {
  const guestProfile = await getGuestProfile();
  const guestSwipes = await getGuestSwipes();

  if (guestProfile?.preferred_gender) {
    const { error: profileError } = await supabase
      .from('profiles')
      .update({
        preferred_gender: guestProfile.preferred_gender,
        preferred_stroke_count: guestProfile.preferred_stroke_count,
        preferred_sound_count: guestProfile.preferred_sound_count,
        preferred_kanji_count: guestProfile.preferred_kanji_count,
        preferred_included_kanji: guestProfile.preferred_included_kanji,
      })
      .eq('id', userId);

    if (profileError) throw profileError;
  }

  if (guestSwipes.length > 0) {
    const rows = guestSwipes.map((s) => ({
      user_id: userId,
      name_id: s.name_id,
      liked: s.liked,
    }));

    const { error: swipesError } = await supabase
      .from('swipes')
      .upsert(rows, { onConflict: 'user_id,name_id' });

    if (swipesError) throw swipesError;
  }

  await disableGuestMode();
}
