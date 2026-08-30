import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { Button } from '../../../components/ui/Button';
import { NameWordCluster } from '../../../components/NameWordCluster';
import { SwipeDonutChart } from '../../../components/SwipeDonutChart';
import { useAuth } from '../../../contexts/AuthContext';
import { confirm, notify } from '../../../lib/alert';
import {
  deleteAllGuestSwipes,
  getGuestSwipes,
  updateGuestSwipe,
} from '../../../lib/guestStorage';
import { supabase } from '../../../lib/supabase';
import { GENDER_LABELS } from '../../../lib/names';
import { BabyName, Gender, LikedName } from '../../../lib/types';
import { colors, radius, spacing, typography } from '../../../lib/theme';

const GENDER_ORDER: Gender[] = ['boy', 'girl', 'unisex'];

type ListTab = 'liked' | 'meh' | 'matches';

function genderColor(gender: Gender) {
  return gender === 'boy' ? '#7BA4C4' : gender === 'girl' ? '#C47B9A' : colors.primaryLight;
}

export default function LikesScreen() {
  const { session, profile, couple, partner, isGuest, activeUserId } = useAuth();
  const [likedNames, setLikedNames] = useState<LikedName[]>([]);
  const [mehNames, setMehNames] = useState<BabyName[]>([]);
  const [totalSwiped, setTotalSwiped] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [listTab, setListTab] = useState<ListTab>('liked');

  const isPaired = couple?.user2_id != null;

  const load = useCallback(async () => {
    if (!session && !isGuest) {
      setLoading(false);
      return;
    }

    try {
      let allSwipes: { name_id: string; liked: boolean; created_at: string }[];

      if (isGuest) {
        allSwipes = await getGuestSwipes();
      } else {
        const { data: mySwipes } = await supabase
          .from('swipes')
          .select('name_id, liked, created_at')
          .eq('user_id', session!.user.id);
        allSwipes = mySwipes ?? [];
      }

      setTotalSwiped(allSwipes.length);

      const myLikes = allSwipes.filter((s) => s.liked);
      const myMehs = allSwipes.filter((s) => !s.liked);

      if (!allSwipes.length) {
        setLikedNames([]);
        setMehNames([]);
        return;
      }

      const allIds = allSwipes.map((s) => s.name_id);
      const { data: names } = await supabase.from('names').select('*').in('id', allIds);
      const nameMap = new Map((names ?? []).map((n) => [n.id, n as BabyName]));

      const likedAtMap = new Map(myLikes.map((s) => [s.name_id, s.created_at]));
      const mehAtMap = new Map(myMehs.map((s) => [s.name_id, s.created_at]));

      let partnerLikedIds = new Set<string>();
      if (!isGuest && isPaired && couple && session?.user) {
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

      const liked: LikedName[] = [];
      for (const s of myLikes) {
        const name = nameMap.get(s.name_id);
        if (!name) continue;
        liked.push({
          ...name,
          liked_at: likedAtMap.get(s.name_id),
          is_match: partnerLikedIds.has(s.name_id),
        });
      }

      liked.sort((a, b) => {
        if (a.is_match !== b.is_match) return a.is_match ? -1 : 1;
        return (b.liked_at ?? '').localeCompare(a.liked_at ?? '');
      });

      const meh: BabyName[] = [];
      for (const s of myMehs) {
        const name = nameMap.get(s.name_id);
        if (name) meh.push(name);
      }
      meh.sort((a, b) => {
        const aAt = mehAtMap.get(a.id) ?? '';
        const bAt = mehAtMap.get(b.id) ?? '';
        return bAt.localeCompare(aAt);
      });

      setLikedNames(liked);
      setMehNames(meh);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session, couple, isPaired, isGuest]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void load();
  }, [load]);

  const removeLike = useCallback(
    async (name: LikedName) => {
      if (!session && !isGuest) return;

      if (isGuest) {
        await updateGuestSwipe(name.id, false);
      } else {
        const { error } = await supabase
          .from('swipes')
          .update({ liked: false })
          .eq('user_id', session!.user.id)
          .eq('name_id', name.id);

        if (error) {
          notify('更新できませんでした', error.message);
          return;
        }
      }

      setLikedNames((prev) => prev.filter((n) => n.id !== name.id));
      setMehNames((prev) => [name, ...prev.filter((n) => n.id !== name.id)]);
    },
    [session, isGuest],
  );

  const moveToLiked = useCallback(
    async (name: BabyName) => {
      if (!session && !isGuest) return;

      if (isGuest) {
        await updateGuestSwipe(name.id, true);
      } else {
        const { error } = await supabase
          .from('swipes')
          .update({ liked: true })
          .eq('user_id', session!.user.id)
          .eq('name_id', name.id);

        if (error) {
          notify('更新できませんでした', error.message);
          return;
        }
      }

      setMehNames((prev) => prev.filter((n) => n.id !== name.id));
      setLikedNames((prev) => [
        {
          ...name,
          liked_at: new Date().toISOString(),
          is_match: false,
        },
        ...prev.filter((n) => n.id !== name.id),
      ]);
    },
    [session, isGuest],
  );

  const handleRemoveLike = useCallback(
    (name: LikedName) => {
      confirm(
        '好きから外しますか？',
        `「${name.name}（${name.reading}）」を好きな名前から外します。${
          name.is_match ? '\nマッチからも外れます。' : ''
        }`,
        () => {
          void removeLike(name);
        },
        { confirmLabel: '外す', destructive: true },
      );
    },
    [removeLike],
  );

  const handleMoveToLiked = useCallback(
    (name: BabyName) => {
      confirm(
        '好きに移しますか？',
        `「${name.name}（${name.reading}）」を好きな名前に追加します。`,
        () => {
          void moveToLiked(name);
        },
        { confirmLabel: '好きにする' },
      );
    },
    [moveToLiked],
  );

  const resetSwipes = useCallback(async () => {
    if (!session && !isGuest) return;

    if (isGuest) {
      await deleteAllGuestSwipes();
    } else {
      const { error } = await supabase.from('swipes').delete().eq('user_id', session!.user.id);
      if (error) {
        notify('リセットできませんでした', error.message);
        return;
      }
    }

    setLikedNames([]);
    setMehNames([]);
    setTotalSwiped(0);
    setListTab('liked');
    notify('リセットしました', 'スワイプの記録をすべて削除しました');
  }, [session, isGuest]);

  const handleReset = useCallback(() => {
    confirm(
      'スワイプ記録をリセットしますか？',
      isPaired
        ? '好き・イマイチ・マッチの記録がすべて削除されます。この操作は取り消せません。'
        : '好き・イマイチの記録がすべて削除されます。この操作は取り消せません。',
      () => {
        void resetSwipes();
      },
      { confirmLabel: 'すべて削除する', destructive: true },
    );
  }, [isPaired, resetSwipes]);

  const tendency = useMemo(() => {
    const byGender: Record<Gender, number> = { boy: 0, girl: 0, unisex: 0 };
    likedNames.forEach((n) => {
      byGender[n.gender] += 1;
    });
    return { total: likedNames.length, byGender };
  }, [likedNames]);

  const matches = useMemo(() => likedNames.filter((n) => n.is_match), [likedNames]);
  const hasAnyHistory = totalSwiped > 0;

  const tabs = useMemo(() => {
    const items: { key: ListTab; label: string; count: number }[] = [
      { key: 'liked', label: '好き', count: likedNames.length },
      { key: 'meh', label: 'イマイチ', count: mehNames.length },
    ];
    if (isPaired) {
      items.push({ key: 'matches', label: 'マッチ', count: matches.length });
    }
    return items;
  }, [likedNames.length, mehNames.length, matches.length, isPaired]);

  if (!session && !isGuest) {
    return <Redirect href="/(auth)/login" />;
  }

  const activeTab = listTab === 'matches' && !isPaired ? 'liked' : listTab;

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
          {!hasAnyHistory ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyEmoji}>♡</Text>
              <Text style={styles.emptyTitle}>まだスワイプがありません</Text>
              <Text style={styles.emptyText}>
                スワイプで名前を選ぶと、好き・イマイチがここに表示されます
              </Text>
              <Button
                title="スワイプを始める"
                onPress={() => router.replace('/(main)/(tabs)/swipe')}
                style={styles.emptyButton}
              />
            </View>
          ) : (
            <>
              {likedNames.length > 0 && activeUserId ? (
                <NameWordCluster
                  likedNames={likedNames}
                  paired={isPaired}
                  userId={activeUserId}
                />
              ) : null}

              <View style={styles.statsCard}>
                <SwipeDonutChart
                  liked={tendency.total}
                  meh={mehNames.length}
                  total={totalSwiped}
                  matchCount={matches.length}
                  showMatch={isPaired}
                />

                {likedNames.length > 0 && (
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
                                {
                                  width: `${Math.round(ratio * 100)}%`,
                                  backgroundColor: genderColor(g),
                                },
                              ]}
                            />
                          </View>
                          <Text style={styles.genderCount}>{count}</Text>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>

              {!isPaired && (
                <View style={styles.nudgeCard}>
                  {isGuest ? (
                    <>
                      <Text style={styles.nudgeTitle}>アカウントを作成して保存</Text>
                      <Text style={styles.nudgeText}>
                        ゲストモードのデータはこの端末だけに保存されています。アカウントを作成すると、好き・イマイチの記録を引き継げます。
                      </Text>
                      <Button
                        title="新規登録 / ログイン"
                        onPress={() => router.replace('/(auth)/login')}
                        variant="secondary"
                      />
                    </>
                  ) : (
                    <>
                      <Text style={styles.nudgeTitle}>ふたりで選ぶともっと楽しい</Text>
                      <Text style={styles.nudgeText}>
                        ペアを設定すると、お互いが「好き」にした名前がマッチとして表示されます
                      </Text>
                      <Button
                        title="ペアを設定する"
                        onPress={() => router.replace('/(main)/(tabs)/pair')}
                        variant="secondary"
                      />
                    </>
                  )}
                </View>
              )}

              <View style={styles.listTabs}>
                {tabs.map((tab) => {
                  const selected = activeTab === tab.key;
                  return (
                    <Pressable
                      key={tab.key}
                      onPress={() => setListTab(tab.key)}
                      style={[styles.listTab, selected && styles.listTabActive]}
                    >
                      <Text style={[styles.listTabLabel, selected && styles.listTabLabelActive]}>
                        {tab.label}
                      </Text>
                      <Text style={[styles.listTabCount, selected && styles.listTabCountActive]}>
                        {tab.count}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {activeTab === 'liked' && (
                <View style={styles.section}>
                  <Text style={styles.sectionHint}>あとからイマイチに戻せます</Text>
                  {likedNames.length === 0 ? (
                    <Text style={styles.emptySectionText}>まだ好きにした名前はありません</Text>
                  ) : (
                    likedNames.map((n) => (
                      <View key={n.id} style={styles.nameCard}>
                        <View style={styles.nameHeader}>
                          <View
                            style={[
                              styles.genderBadge,
                              { backgroundColor: genderColor(n.gender) + '20' },
                            ]}
                          >
                            <Text style={[styles.genderBadgeText, { color: genderColor(n.gender) }]}>
                              {GENDER_LABELS[n.gender]}
                            </Text>
                          </View>
                          {n.is_match && <Text style={styles.matchTag}>マッチ</Text>}
                        </View>
                        <Text style={styles.nameKanji}>{n.name}</Text>
                        <Text style={styles.nameReading}>{n.reading}</Text>
                        <Pressable
                          onPress={() => handleRemoveLike(n)}
                          style={({ pressed }) => [
                            styles.removeButton,
                            pressed && styles.actionPressed,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`${n.name}を好きから外す`}
                        >
                          <MaterialCommunityIcons
                            name="heart-off-outline"
                            size={16}
                            color={colors.dislike}
                          />
                          <Text style={styles.removeButtonText}>イマイチに移す</Text>
                        </Pressable>
                      </View>
                    ))
                  )}
                </View>
              )}

              {activeTab === 'meh' && (
                <View style={styles.section}>
                  <Text style={styles.sectionHint}>
                    時間が経って気になったら、好きに移せます
                  </Text>
                  {mehNames.length === 0 ? (
                    <Text style={styles.emptySectionText}>イマイチにした名前はまだありません</Text>
                  ) : (
                    mehNames.map((n) => (
                      <View key={n.id} style={styles.nameCard}>
                        <View style={styles.nameHeader}>
                          <View
                            style={[
                              styles.genderBadge,
                              { backgroundColor: genderColor(n.gender) + '20' },
                            ]}
                          >
                            <Text style={[styles.genderBadgeText, { color: genderColor(n.gender) }]}>
                              {GENDER_LABELS[n.gender]}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.nameKanji}>{n.name}</Text>
                        <Text style={styles.nameReading}>{n.reading}</Text>
                        <Pressable
                          onPress={() => handleMoveToLiked(n)}
                          style={({ pressed }) => [
                            styles.likeButton,
                            pressed && styles.actionPressed,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`${n.name}を好きに移す`}
                        >
                          <MaterialCommunityIcons name="heart-outline" size={16} color={colors.like} />
                          <Text style={styles.likeButtonText}>好きに移す</Text>
                        </Pressable>
                      </View>
                    ))
                  )}
                </View>
              )}

              {activeTab === 'matches' && (
                <View style={styles.section}>
                  <Text style={styles.sectionHint}>
                    {profile?.display_name} と {partner?.display_name} の両方が好きな名前
                  </Text>
                  {matches.length === 0 ? (
                    <Text style={styles.emptySectionText}>まだマッチした名前はありません</Text>
                  ) : (
                    matches.map((n) => (
                      <View key={n.id} style={[styles.nameCard, styles.matchCard]}>
                        <View style={styles.nameHeader}>
                          <View
                            style={[
                              styles.genderBadge,
                              { backgroundColor: genderColor(n.gender) + '20' },
                            ]}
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
                        <Pressable
                          onPress={() => handleRemoveLike(n)}
                          style={({ pressed }) => [
                            styles.removeButton,
                            pressed && styles.actionPressed,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`${n.name}を好きから外す`}
                        >
                          <MaterialCommunityIcons
                            name="heart-off-outline"
                            size={16}
                            color={colors.dislike}
                          />
                          <Text style={styles.removeButtonText}>イマイチに移す</Text>
                        </Pressable>
                      </View>
                    ))
                  )}
                </View>
              )}

              <View style={styles.resetSection}>
                <Text style={styles.resetHint}>
                  はじめからやり直したいときは、スワイプ記録をリセットできます
                </Text>
                <Button
                  title="スワイプ記録をリセット"
                  onPress={handleReset}
                  variant="secondary"
                />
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
  listTabs: {
    flexDirection: 'row',
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  listTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: radius.full,
  },
  listTabActive: {
    backgroundColor: colors.primary + '14',
  },
  listTabLabel: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textMuted,
  },
  listTabLabelActive: {
    color: colors.primary,
  },
  listTabCount: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '500',
  },
  listTabCountActive: {
    color: colors.primary,
  },
  section: {
    gap: spacing.sm,
  },
  sectionHint: {
    ...typography.caption,
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  emptySectionText: {
    ...typography.body,
    color: colors.textMuted,
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  nameCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  removeButton: {
    marginTop: spacing.md,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.dislikeBg,
  },
  likeButton: {
    marginTop: spacing.md,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.likeBg,
  },
  actionPressed: {
    opacity: 0.75,
  },
  removeButtonText: {
    ...typography.caption,
    color: colors.dislike,
    fontWeight: '600',
  },
  likeButtonText: {
    ...typography.caption,
    color: colors.like,
    fontWeight: '600',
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
  resetSection: {
    marginTop: spacing.lg,
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  resetHint: {
    ...typography.caption,
    color: colors.textMuted,
    lineHeight: 18,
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
