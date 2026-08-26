import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';
import { NamePreferencesForm } from '../components/NamePreferencesForm';
import { useAuth } from '../contexts/AuthContext';
import { colors, spacing, typography } from '../lib/theme';

export default function OnboardingScreen() {
  const { session, profile, loading, updateNamePreferences } = useAuth();

  if (!session) {
    return <Redirect href="/(auth)/login" />;
  }

  if (!loading && profile?.preferred_gender) {
    return <Redirect href="/(main)/(tabs)/swipe" />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <LinearGradient colors={['#FAF8F5', '#F3EEE7']} style={styles.gradient}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>どんな名前を探していますか？</Text>
          <Text style={styles.note}>あとから設定で変更できます</Text>

          <NamePreferencesForm
            submitLabel="はじめる"
            onSubmit={async (prefs) => {
              await updateNamePreferences(prefs);
              router.replace('/(main)/(tabs)/swipe');
            }}
          />
        </ScrollView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  gradient: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    justifyContent: 'center',
    gap: spacing.lg,
  },
  title: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 30,
    color: colors.text,
    letterSpacing: 2,
    lineHeight: 42,
  },
  note: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: -spacing.sm,
  },
});
