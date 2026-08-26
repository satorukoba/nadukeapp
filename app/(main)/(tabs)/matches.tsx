import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';
import { Button } from '../../../components/ui/Button';
import { useAuth } from '../../../contexts/AuthContext';
import { supabase } from '../../../lib/supabase';
import { GENDER_LABELS } from '../../../lib/names';
import { Gender, LikedName } from '../../../lib/types';
import { colors, radius, spacing, typography } from '../../../lib/theme';

const GENDER_ORDER: Gender[] = ['boy', 'girl', 'unisex'];

function genderColor(gender: Gender) {
  return gender === 'boy' ? '#7BA4C4' : gender === 'girl' ? '#C47B9A' : colors.primaryLight;
}

export default function LikesScreen() {
  const { session, profile, couple, partner } = useAuth();
  const [likedNames, setLikedNames] = useState<LikedName[]>([]);
  const [totalSwiped, setTotalSwiped] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const isPaired = couple?.user2_id != null;

  const load = useCallback(async () => {
    if (!session?.user) {
      setLoading(false);
      return;
    }

    try {
      const { data: mySwipes } = await supabase
        .from('swipes')
        .select('name_id, liked, created_at')
        .eq('user_id', session.user.id);

      const allSwipes = mySwipes ?? [];
      setTotalSwiped(allSwipes.length);

      const myLikes = allSwipes.filter((s) => s.liked);
      if (!myLikes.length) {
        setLikedNames([]);
        return;
      }

      const likedIds = myLikes.map((s) => s.name_id);
      const { data: names } = await supabase.from('names').select('*').in('id', likedIds);

      const likedAtMap = new Map(myLikes.map((s) => [s.name_id, s.created_at]));

      let partnerLikedIds = new Set<string>();
      if (isPaired && couple) {
        const partnerId =
          couple.user1_id === session.user.id ? couple.user2_id : couple.user1_id;
        if (partnerId) {
          const { data: partnerLikes } = await supabase
            .from('swipes')
            .select('name_id')
            .eq('user_id', partnerId)
            .eq('liked', true);
          partnerLikedIds = new Set(partnerLikes?.map((s) => s.name_id) ?? []);
        }
      }

      const result: LikedName[] = (names ?? []).map((n) => ({
        ...n,
        liked_at: likedAtMap.get(n.id),
        is_match: partnerLikedIds.has(n.id),
      }));

      result.sort((a, b) => {
        if (a.is_match !== b.is_match) return a.is_match ? -1 : 1;
        return (b.liked_at ?? '').localeCompare(a.liked_at ?? '');
      });

      setLikedNames(result);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session, couple, isPaired]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load();
  }, [load]);

  const tendency = useMemo(() => {
    const byGender: Record<Gender, number> = { boy: 0, girl: 0, unisex: 0 };
    likedNames.forEach((n) => {
      byGender[n.gender] += 1;
    });
    return { total: likedNames.length, byGender };
  }, [likedNames]);

  const matches = useMemo(() => likedNames.filter((n) => n.is_match), [likedNames]);

  if (!session) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>好み</Text>
        <Text style={styles.subtitle}>
          {isPaired ? '好みの傾向と、ふたりのマッチ' : '好みの傾向'}
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          showsVerticalScrollIndicator={false}
        >
          {likedNames.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyEmoji}>♡</Text>
              <Text style={styles.emptyTitle}>まだ好きな名前がありません</Text>
              <Text style={styles.emptyText}>
                スワイプで気に入った名前を右にスワイプすると、{'\n'}ここに表示されます
              </Text>
              <Button
                title="スワイプを始める"
                onPress={() => router.replace('/(main)/(tabs)/swipe')}
                style={styles.emptyButton}
              />
            </View>
          ) : (
            <>
              <View style={styles.statsCard}>
                <View style={styles.statsRow}>
                  <View style={styles.statBox}>
                    <Text style={styles.statNumber}>{tendency.total}</Text>
                    <Text style={styles.statLabel}>好き</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statBox}>
                    <Text style={styles.statNumber}>{totalSwiped}</Text>
                    <Text style={styles.statLabel}>スワイプ</Text>
                  </View>
                  {isPaired && (
                    <>
                      <View style={styles.statDivider} />
                      <View style={styles.statBox}>
                        <Text style={[styles.statNumber, { color: colors.like }]}>
                          {matches.length}
                        </Text>
                        <Text style={styles.statLabel}>マッチ</Text>
                      </View>
                    </>
                  )}
                </View>

                <View style={styles.genderSection}>
                  {GENDER_ORDER.map((g) => {
                    const count = tendency.byGender[g];
                    const ratio = tendency.total > 0 ? count / tendency.total : 0;
                    return (
                      <View key={g} style={styles.genderRow}>
                        <Text style={styles.genderLabel}>{GENDER_LABELS[g]}</Text>
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.barFill,
                              { width: `${Math.round(ratio * 100)}%`, backgroundColor: genderColor(g) },
                            ]}
                          />
                        </View>
                        <Text style={styles.genderCount}>{count}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>

              {!isPaired && (
                <View style={styles.nudgeCard}>
                  <Text style={styles.nudgeTitle}>ふたりで選ぶともっと楽しい</Text>
                  <Text style={styles.nudgeText}>
                    ペアを設定すると、お互いが「好き」にした名前がマッチとして表示されます
                  </Text>
                  <Button
                    title="ペアを設定する"
                    onPress={() => router.replace('/(main)/(tabs)/pair')}
                    variant="secondary"
                  />
                </View>
              )}

              {isPaired && matches.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>ふたりのマッチ</Text>
                  {matches.map((n) => (
                    <View key={n.id} style={[styles.nameCard, styles.matchCard]}>
                      <View style={styles.nameHeader}>
                        <View
                          style={[styles.genderBadge, { backgroundColor: genderColor(n.gender) + '20' }]}
                        >
                          <Text style={[styles.genderBadgeText, { color: genderColor(n.gender) }]}>
                            {GENDER_LABELS[n.gender]}
                          </Text>
                        </View>
                        <Text style={styles.matchHeart}>♡</Text>
                      </View>
                      <Text style={styles.nameKanji}>{n.name}</Text>
                      <Text style={styles.nameReading}>{n.reading}</Text>
                      <Text style={styles.matchUsers}>
                        {profile?.display_name} & {partner?.display_name}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  あなたが好きな名前（{likedNames.length}）
                </Text>
                {likedNames.map((n) => (
                  <View key={n.id} style={styles.nameCard}>
                    <View style={styles.nameHeader}>
                      <View
                        style={[styles.genderBadge, { backgroundColor: genderColor(n.gender) + '20' }]}
                      >
                        <Text style={[styles.genderBadgeText, { color: genderColor(n.gender) }]}>
                          {GENDER_LABELS[n.gender]}
                        </Text>
                      </View>
                      {n.is_match && <Text style={styles.matchTag}>マッチ</Text>}
                    </View>
                    <Text style={styles.nameKanji}>{n.name}</Text>
                    <Text style={styles.nameReading}>{n.reading}</Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  title: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 28,
    color: colors.text,
    letterSpacing: 4,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  scroll: {
    padding: spacing.lg,
    paddingTop: 0,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  statsCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statNumber: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 32,
    color: colors.text,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: colors.border,
  },
  genderSection: {
    gap: spacing.sm,
  },
  genderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  genderLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    width: 68,
  },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  barFill: {
    height: 8,
    borderRadius: radius.full,
  },
  genderCount: {
    ...typography.caption,
    color: colors.textSecondary,
    width: 24,
    textAlign: 'right',
  },
  nudgeCard: {
    backgroundColor: colors.primaryLight + '18',
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.primaryLight + '40',
  },
  nudgeTitle: {
    ...typography.subtitle,
    fontWeight: '600',
    color: colors.text,
  },
  nudgeText: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: spacing.xs,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.subtitle,
    fontWeight: '600',
    color: colors.text,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  nameCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  matchCard: {
    backgroundColor: colors.likeBg,
    borderColor: colors.like + '40',
  },
  nameHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
    minHeight: 24,
  },
  genderBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  genderBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  matchHeart: {
    fontSize: 20,
    color: colors.like,
  },
  matchTag: {
    ...typography.caption,
    color: colors.like,
    fontWeight: '600',
  },
  nameKanji: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 32,
    color: colors.text,
    letterSpacing: 4,
  },
  nameReading: {
    ...typography.body,
    color: colors.textSecondary,
    letterSpacing: 3,
    marginTop: spacing.xs,
  },
  matchUsers: {
    ...typography.caption,
    color: colors.like,
    fontWeight: '500',
    marginTop: spacing.md,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  emptyEmoji: {
    fontSize: 40,
    color: colors.textMuted,
  },
  emptyTitle: {
    ...typography.title,
    fontSize: 20,
    color: colors.text,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  emptyButton: {
    marginTop: spacing.md,
    minWidth: 200,
  },
});
