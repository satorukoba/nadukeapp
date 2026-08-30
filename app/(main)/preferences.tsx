import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';
import { NamePreferencesForm } from '../../components/NamePreferencesForm';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../contexts/AuthContext';
import { profileToNamePreferences } from '../../lib/nameFilters';
import { colors, spacing } from '../../lib/theme';

export default function PreferencesScreen() {
  const { session, profile, isGuest, updateNamePreferences } = useAuth();

  if (!session && !isGuest) {
    return <Redirect href="/(auth)/login" />;
  }

  if (!profile?.preferred_gender) {
    return <Redirect href="/onboarding" />;
  }

  const initial = profileToNamePreferences(profile);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Button
          title="← 戻る"
          onPress={() => router.back()}
          variant="ghost"
          style={styles.backButton}
        />

        <View style={styles.header}>
          <Text style={styles.title}>探している条件</Text>
        </View>

        <NamePreferencesForm
          initial={initial}
          submitLabel="保存する"
          onSubmit={async (prefs) => {
            await updateNamePreferences(prefs);
            router.back();
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 0,
    minHeight: 40,
  },
  header: {
    marginBottom: spacing.sm,
  },
  title: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 28,
    color: colors.text,
    letterSpacing: 4,
  },
});
