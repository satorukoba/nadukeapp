import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect } from 'expo-router';
import { PairQrCode } from '../../../components/PairQrCode';
import { PairQrScanner } from '../../../components/PairQrScanner';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { useAuth } from '../../../contexts/AuthContext';
import { notify } from '../../../lib/alert';
import { isValidPairCode } from '../../../lib/pairCode';
import { sharePairCode, sharePairCodeToLine } from '../../../lib/pairShare';
import { colors, radius, spacing, typography } from '../../../lib/theme';

type JoinMode = 'id' | 'qr';

export default function PairScreen() {
  const { session, profile, couple, partner, isGuest, createCouple, joinCouple, refreshProfile } = useAuth();
  const [inviteCode, setInviteCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinMode, setJoinMode] = useState<JoinMode>('id');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const handleCreate = async () => {
    setLoading(true);
    try {
      const code = await createCouple();
      setInviteCode(code);
      notify('ペアIDを発行しました', `ペアID: ${code}\nQRコードまたはIDをパートナーに共有してください`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'エラーが発生しました';
      notify('エラー', message);
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = useCallback(async (codeInput?: string) => {
    const code = (codeInput ?? joinCode).trim().toUpperCase();
    if (!isValidPairCode(code)) {
      notify('ペアIDを確認してください', '6文字のコードを入力してください');
      return;
    }

    setLoading(true);
    try {
      await joinCouple(code);
      setJoinCode('');
      notify('ペアが成立しました', 'さっそく名前選びを始めましょう');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'エラーが発生しました';
      notify('エラー', message);
    } finally {
      setLoading(false);
    }
  }, [joinCode, joinCouple]);

  const copyCode = useCallback(async () => {
    const code = inviteCode || couple?.invite_code;
    if (code) {
      await Clipboard.setStringAsync(code);
      notify('コピーしました', `ペアID: ${code}`);
    }
  }, [inviteCode, couple]);

  const shareToLine = useCallback(async () => {
    const code = inviteCode || couple?.invite_code;
    if (!code) return;
    try {
      await sharePairCodeToLine(code);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '共有に失敗しました';
      notify('エラー', message);
    }
  }, [inviteCode, couple]);

  const shareOther = useCallback(async () => {
    const code = inviteCode || couple?.invite_code;
    if (!code) return;
    try {
      await sharePairCode(code);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '共有に失敗しました';
      notify('エラー', message);
    }
  }, [inviteCode, couple]);

  const handleScan = useCallback(
    (code: string) => {
      setJoinCode(code);
      void handleJoin(code);
    },
    [handleJoin],
  );

  if (!session && !isGuest) {
    return <Redirect href="/(auth)/login" />;
  }

  if (isGuest) {
    return <Redirect href="/(main)/(tabs)/profile" />;
  }

  const isPaired = couple?.user2_id != null;
  const currentCode = inviteCode || couple?.invite_code;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>ペア設定</Text>
          <Text style={styles.subtitle}>パートナーとつながって、一緒に名前を選びましょう</Text>
        </View>

        {isPaired ? (
          <View style={styles.pairedCard}>
            <View style={styles.pairedBadge}>
              <Text style={styles.pairedBadgeText}>ペア成立</Text>
            </View>
            <Text style={styles.pairedNames}>
              {profile?.display_name} × {partner?.display_name}
            </Text>
            <Text style={styles.pairedHint}>
              スワイプで名前を選び、「好み」でふたりのマッチを確認できます
            </Text>
          </View>
        ) : couple ? (
          <View style={styles.waitingCard}>
            <Text style={styles.waitingTitle}>パートナーを待っています</Text>
            <Text style={styles.waitingSubtitle}>このQRコードまたはペアIDをパートナーに共有してください</Text>
            {currentCode && <PairQrCode code={currentCode} />}
            <View style={styles.codeBox}>
              <Text style={styles.codeLabel}>ペアID</Text>
              <Text style={styles.codeText}>{currentCode}</Text>
            </View>
            <View style={styles.shareActions}>
              <Button title="LINEで送る" onPress={shareToLine} />
              <Button title="ほかの方法で共有" onPress={shareOther} variant="secondary" />
              <Button title="コピーする" onPress={copyCode} variant="ghost" />
            </View>
          </View>
        ) : (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>ペアを作成する</Text>
            <Text style={styles.sectionDesc}>ペアIDとQRコードが発行されます</Text>
            <Button title="ペアIDを発行" onPress={handleCreate} loading={loading} />
          </View>
        )}

        {!isPaired && (
          <>
            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>参加する</Text>
              <View style={styles.dividerLine} />
            </View>

            <View style={styles.modeTabs}>
              <Pressable
                onPress={() => setJoinMode('id')}
                style={[styles.modeTab, joinMode === 'id' && styles.modeTabActive]}
              >
                <MaterialCommunityIcons
                  name="magnify"
                  size={18}
                  color={joinMode === 'id' ? colors.primary : colors.textMuted}
                />
                <Text style={[styles.modeTabText, joinMode === 'id' && styles.modeTabTextActive]}>
                  ペアIDで参加
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setJoinMode('qr')}
                style={[styles.modeTab, joinMode === 'qr' && styles.modeTabActive]}
              >
                <MaterialCommunityIcons
                  name="qrcode-scan"
                  size={18}
                  color={joinMode === 'qr' ? colors.primary : colors.textMuted}
                />
                <Text style={[styles.modeTabText, joinMode === 'qr' && styles.modeTabTextActive]}>
                  QRコード
                </Text>
              </Pressable>
            </View>

            <View style={styles.section}>
              {joinMode === 'id' ? (
                <>
                  <Text style={styles.sectionDesc}>パートナーから受け取った6文字のIDを入力</Text>
                  <Input
                    placeholder="ABC123"
                    value={joinCode}
                    onChangeText={(text) => setJoinCode(text.toUpperCase())}
                    autoCapitalize="characters"
                    maxLength={6}
                    style={styles.codeInput}
                  />
                  <Button title="ペアに参加" onPress={() => handleJoin()} loading={loading} />
                </>
              ) : (
                <>
                  <Text style={styles.sectionDesc}>パートナーのQRコードを読み取ってください</Text>
                  <Button
                    title="QRコードを読み取る"
                    onPress={() => setScannerOpen(true)}
                    loading={loading}
                    variant="secondary"
                  />
                </>
              )}
            </View>
          </>
        )}
      </ScrollView>

      <PairQrScanner
        visible={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={handleScan}
      />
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
    marginBottom: spacing.xl,
  },
  title: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 32,
    color: colors.text,
    letterSpacing: 4,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    lineHeight: 24,
  },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.subtitle,
    fontWeight: '600',
    color: colors.text,
  },
  sectionDesc: {
    ...typography.body,
    color: colors.textSecondary,
  },
  modeTabs: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  modeTabActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary + '12',
  },
  modeTabText: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '600',
  },
  modeTabTextActive: {
    color: colors.primary,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.lg,
    gap: spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '600',
  },
  waitingCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    alignItems: 'center',
    gap: spacing.md,
  },
  waitingTitle: {
    ...typography.subtitle,
    fontWeight: '600',
    color: colors.text,
  },
  waitingSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  codeBox: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderWidth: 2,
    borderColor: colors.primaryLight,
    borderStyle: 'dashed',
    alignItems: 'center',
    gap: spacing.xs,
  },
  codeLabel: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '600',
  },
  codeText: {
    fontSize: 36,
    fontWeight: '600',
    color: colors.primary,
    letterSpacing: 8,
  },
  shareActions: {
    width: '100%',
    gap: spacing.sm,
  },
  codeInput: {
    textAlign: 'center',
    fontSize: 24,
    letterSpacing: 6,
    fontWeight: '600',
  },
  pairedCard: {
    backgroundColor: colors.likeBg,
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.like + '40',
  },
  pairedBadge: {
    backgroundColor: colors.like,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  pairedBadgeText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 13,
    letterSpacing: 1,
  },
  pairedNames: {
    fontFamily: 'NotoSansJP_500Medium',
    fontSize: 22,
    color: colors.text,
    letterSpacing: 2,
  },
  pairedHint: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
});
