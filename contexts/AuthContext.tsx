import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { Couple, NamePreferences, Profile } from '../lib/types';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  couple: Couple | null;
  partner: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  signOut: () => Promise<void>;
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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [partner, setPartner] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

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

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      setSession(currentSession);
      if (currentSession?.user) {
        loadProfileData(currentSession.user.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession?.user) {
        loadProfileData(newSession.user.id);
      } else {
        setProfile(null);
        setCouple(null);
        setPartner(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [loadProfileData]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signUp = useCallback(async (email: string, password: string, displayName: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user) {
      await loadProfileData(session.user.id);
    }
  }, [session, loadProfileData]);

  const updateNamePreferences = useCallback(async (prefs: NamePreferences) => {
    if (!session?.user) throw new Error('ログインが必要です');

    const { error } = await supabase
      .from('profiles')
      .update({
        preferred_gender: prefs.preferred_gender,
        preferred_stroke_count: prefs.preferred_stroke_count,
        preferred_sound_count: prefs.preferred_sound_count,
      })
      .eq('id', session.user.id);

    if (error) throw error;
    await loadProfileData(session.user.id);
  }, [session, loadProfileData]);

  const createCouple = useCallback(async () => {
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
  }, [session, loadProfileData]);

  const joinCouple = useCallback(async (inviteCode: string) => {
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
  }, [session, loadProfileData]);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      couple,
      partner,
      loading,
      signIn,
      signUp,
      signOut,
      refreshProfile,
      updateNamePreferences,
      createCouple,
      joinCouple,
    }),
    [session, profile, couple, partner, loading, signIn, signUp, signOut, refreshProfile, updateNamePreferences, createCouple, joinCouple],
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
