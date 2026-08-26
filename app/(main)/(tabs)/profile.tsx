import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';
import { Button } from '../../../components/ui/Button';
import { useAuth } from '../../../contexts/AuthContext';
import { confirm } from '../../../lib/alert';
import { formatNamePreferencesSummary } from '../../../lib/preferenceLabels';
import { colors, radius, spacing, typography } from '../../../lib/theme';

export default function ProfileScreen() {
  const { session, profile, partner, couple, signOut } = useAuth();

  const handleSignOut = () => {
    confirm(
      'ログアウト',
      'ログアウトしますか？',
      async () => {
        await signOut();
        router.replace('/(auth)/login');
      },
      { confirmLabel: 'ログアウト', destructive: true },
    );
  };

  if (!session) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>設定</Text>
        </View>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {profile?.display_name?.charAt(0) ?? '?'}
            </Text>
          </View>
          <Text style={styles.displayName}>{profile?.display_name}</Text>
          <Text style={styles.email}>{session.user.email}</Text>
        </View>

        <View style={styles.infoSection}>
          <Text style={styles.infoLabel}>探している条件</Text>
          <View style={styles.infoCard}>
            <Text style={styles.infoValue}>
              {profile ? formatNamePreferencesSummary(profile) : '未設定'}
            </Text>
            <Text style={styles.infoSub}>スワイプに表示する名前の条件</Text>
            <Button
              title="条件を変更する"
              onPress={() => router.push('/(main)/preferences')}
              variant="secondary"
              style={styles.preferenceButton}
            />
          </View>
        </View>

        <View style={styles.infoSection}>
          <Text style={styles.infoLabel}>ペア状態</Text>
          <View style={styles.infoCard}>
            {couple?.user2_id ? (
              <>
                <Text style={styles.infoValue}>
                  {profile?.display_name} × {partner?.display_name}
                </Text>
                <Text style={styles.infoSub}>ペア成立中</Text>
              </>
            ) : couple ? (
              <>
                <Text style={styles.infoValue}>パートナー待ち</Text>
                <Text style={styles.infoSub}>ペアID: {couple.invite_code}</Text>
              </>
            ) : (
              <>
                <Text style={styles.infoValue}>未設定</Text>
                <Text style={styles.infoSub}>ペアタブから設定できます</Text>
              </>
            )}
          </View>
        </View>

        <View style={styles.aboutSection}>
          <Text style={styles.aboutTitle}>このアプリについて</Text>
          <Text style={styles.aboutText}>
            ふたりで赤ちゃんの名前を選ぶアプリです。{'\n'}
            スワイプして好みを共有し、{'\n'}
            お互いが「好き」にした名前だけがマッチとして表示されます。
          </Text>
        </View>

        <Button
          title="ログアウト"
          onPress={handleSignOut}
          variant="secondary"
          style={styles.logoutButton}
        />

        <Text style={styles.version}>名付け v1.0.0</Text>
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
  },
  header: {
    marginBottom: spacing.lg,
  },
  title: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 28,
    color: colors.text,
    letterSpacing: 4,
  },
  profileCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primaryLight + '40',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  avatarText: {
    fontSize: 28,
    fontWeight: '500',
    color: colors.primary,
  },
  displayName: {
    fontFamily: 'NotoSansJP_500Medium',
    fontSize: 22,
    color: colors.text,
    letterSpacing: 2,
  },
  email: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  infoSection: {
    marginBottom: spacing.lg,
  },
  infoLabel: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '500',
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  infoValue: {
    ...typography.subtitle,
    fontWeight: '600',
    color: colors.text,
  },
  infoSub: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  preferenceButton: {
    marginTop: spacing.md,
  },
  aboutSection: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  aboutTitle: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  aboutText: {
    ...typography.body,
    color: colors.textMuted,
    lineHeight: 24,
  },
  logoutButton: {
    marginBottom: spacing.lg,
  },
  version: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
