import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import {
  disableGuestMode,
  enableGuestMode,
  getGuestId,
  getGuestProfile,
  isGuestModeEnabled,
  migrateGuestDataToUser,
  saveGuestProfile,
  type GuestProfile,
} from '../lib/guestStorage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { Couple, NamePreferences, Profile } from '../lib/types';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  couple: Couple | null;
  partner: Profile | null;
  loading: boolean;
  isGuest: boolean;
  /** Logged-in user id or guest id (for local features like word cluster). */
  activeUserId: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  signOut: () => Promise<void>;
  enterGuestMode: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateNamePreferences: (prefs: NamePreferences) => Promise<void>;
  createCouple: () => Promise<string>;
  joinCouple: (inviteCode: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function buildGuestProfile(userId: string, prefs: GuestProfile | null): Profile {
  return {
    id: userId,
    display_name: prefs?.display_name ?? 'ゲスト',
    couple_id: null,
    preferred_gender: prefs?.preferred_gender ?? null,
    preferred_stroke_count: prefs?.preferred_stroke_count ?? null,
    preferred_sound_count: prefs?.preferred_sound_count ?? null,
    preferred_kanji_count: prefs?.preferred_kanji_count ?? null,
    preferred_included_kanji: prefs?.preferred_included_kanji ?? null,
    created_at: '',
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [partner, setPartner] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);
  const [guestId, setGuestId] = useState<string | null>(null);

  const loadProfileData = useCallback(async (userId: string) => {
    const { data: profileData, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !profileData) {
      setProfile(null);
      setCouple(null);
      setPartner(null);
      return;
    }

    setProfile(profileData);

    if (!profileData.couple_id) {
      setCouple(null);
      setPartner(null);
      return;
    }

    const { data: coupleData } = await supabase
      .from('couples')
      .select('*')
      .eq('id', profileData.couple_id)
      .single();

    setCouple(coupleData);

    if (coupleData) {
      const partnerId =
        coupleData.user1_id === userId ? coupleData.user2_id : coupleData.user1_id;

      if (partnerId) {
        const { data: partnerData } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', partnerId)
          .single();
        setPartner(partnerData);
      } else {
        setPartner(null);
      }
    }
  }, []);

  const loadGuestState = useCallback(async () => {
    const enabled = await isGuestModeEnabled();
    if (!enabled) {
      setIsGuest(false);
      setGuestId(null);
      return false;
    }

    const id = await getGuestId();
    if (!id) {
      await disableGuestMode();
      setIsGuest(false);
      setGuestId(null);
      return false;
    }

    const guestProfile = await getGuestProfile();
    setIsGuest(true);
    setGuestId(id);
    setProfile(buildGuestProfile(id, guestProfile));
    setCouple(null);
    setPartner(null);
    return true;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      void loadGuestState().finally(() => setLoading(false));
      return;
    }

    void (async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);

      if (currentSession?.user) {
        await loadProfileData(currentSession.user.id);
      } else {
        await loadGuestState();
      }

      setLoading(false);
    })();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession?.user) {
        setIsGuest(false);
        setGuestId(null);
        void loadProfileData(newSession.user.id);
      } else {
        void loadGuestState().then((guest) => {
          if (!guest) {
            setProfile(null);
            setCouple(null);
            setPartner(null);
          }
        });
      }
    });

    return () => subscription.unsubscribe();
  }, [loadProfileData, loadGuestState]);

  const migrateGuestIfNeeded = useCallback(async (userId: string) => {
    const wasGuest = await isGuestModeEnabled();
    if (!wasGuest) return;

    await migrateGuestDataToUser(userId);
    setIsGuest(false);
    setGuestId(null);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (data.user) {
      await migrateGuestIfNeeded(data.user.id);
      await loadProfileData(data.user.id);
    }
  }, [migrateGuestIfNeeded, loadProfileData]);

  const signUp = useCallback(async (email: string, password: string, displayName: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error) throw error;
    if (data.user) {
      await migrateGuestIfNeeded(data.user.id);
      await loadProfileData(data.user.id);
    }
  }, [migrateGuestIfNeeded, loadProfileData]);

  const signOut = useCallback(async () => {
    if (isGuest) {
      await disableGuestMode();
      setIsGuest(false);
      setGuestId(null);
      setProfile(null);
      setCouple(null);
      setPartner(null);
      return;
    }

    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, [isGuest]);

  const enterGuestMode = useCallback(async () => {
    const id = await enableGuestMode();
    setIsGuest(true);
    setGuestId(id);
    setSession(null);
    setCouple(null);
    setPartner(null);
    const guestProfile = await getGuestProfile();
    setProfile(buildGuestProfile(id, guestProfile));
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user) {
      await loadProfileData(session.user.id);
      return;
    }
    if (isGuest && guestId) {
      const guestProfile = await getGuestProfile();
      setProfile(buildGuestProfile(guestId, guestProfile));
    }
  }, [session, isGuest, guestId, loadProfileData]);

  const updateNamePreferences = useCallback(async (prefs: NamePreferences) => {
    if (isGuest && guestId) {
      const guestProfile: GuestProfile = {
        display_name: 'ゲスト',
        ...prefs,
      };
      await saveGuestProfile(guestProfile);
      setProfile(buildGuestProfile(guestId, guestProfile));
      return;
    }

    if (!session?.user) throw new Error('ログインが必要です');

    const { error } = await supabase
      .from('profiles')
      .update({
        preferred_gender: prefs.preferred_gender,
        preferred_stroke_count: prefs.preferred_stroke_count,
        preferred_sound_count: prefs.preferred_sound_count,
        preferred_kanji_count: prefs.preferred_kanji_count,
        preferred_included_kanji: prefs.preferred_included_kanji,
      })
      .eq('id', session.user.id);

    if (error) throw new Error(error.message);
    await loadProfileData(session.user.id);
  }, [isGuest, guestId, session, loadProfileData]);

  const createCouple = useCallback(async () => {
    if (isGuest) throw new Error('ペア機能を使うにはアカウント登録が必要です');
    if (!session?.user) throw new Error('ログインが必要です');

    let inviteCode = generateInviteCode();
    let attempts = 0;

    while (attempts < 5) {
      const { data, error } = await supabase
        .from('couples')
        .insert({ invite_code: inviteCode, user1_id: session.user.id })
        .select()
        .single();

      if (!error && data) {
        await supabase
          .from('profiles')
          .update({ couple_id: data.id })
          .eq('id', session.user.id);

        await loadProfileData(session.user.id);
        return inviteCode;
      }

      if (error?.code === '23505') {
        inviteCode = generateInviteCode();
        attempts++;
        continue;
      }

      throw error ?? new Error('ペアの作成に失敗しました');
    }

    throw new Error('ペアIDの生成に失敗しました');
  }, [isGuest, session, loadProfileData]);

  const joinCouple = useCallback(async (inviteCode: string) => {
    if (isGuest) throw new Error('ペア機能を使うにはアカウント登録が必要です');
    if (!session?.user) throw new Error('ログインが必要です');

    const code = inviteCode.trim().toUpperCase();

    const { error } = await supabase.rpc('join_couple_by_code', { code });

    if (error) {
      const raw = error.message ?? '';
      if (raw.includes('INVITE_NOT_FOUND')) {
        throw new Error('ペアIDが見つかりません');
      }
      if (raw.includes('COUPLE_FULL')) {
        throw new Error('このペアは既に成立しています');
      }
      if (raw.includes('OWN_CODE')) {
        throw new Error('自分のペアIDには参加できません');
      }
      throw new Error('ペアへの参加に失敗しました');
    }

    await loadProfileData(session.user.id);
  }, [isGuest, session, loadProfileData]);

  const activeUserId = session?.user?.id ?? guestId;

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      couple,
      partner,
      loading,
      isGuest,
      activeUserId,
      signIn,
      signUp,
      signOut,
      enterGuestMode,
      refreshProfile,
      updateNamePreferences,
      createCouple,
      joinCouple,
    }),
    [
      session,
      profile,
      couple,
      partner,
      loading,
      isGuest,
      activeUserId,
      signIn,
      signUp,
      signOut,
      enterGuestMode,
      refreshProfile,
      updateNamePreferences,
      createCouple,
      joinCouple,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

export function useCanUseApp(): boolean {
  const { session, isGuest } = useAuth();
  return Boolean(session) || isGuest;
}
