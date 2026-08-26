import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { SwipeCard, SwipeCardRef } from '../../../components/SwipeCard';
import { Button } from '../../../components/ui/Button';
import { useAuth } from '../../../contexts/AuthContext';
import { confirm } from '../../../lib/alert';
import { applyNameFilterToQuery, profileToNameFilter } from '../../../lib/nameFilters';
import { formatStrokeCount } from '../../../lib/nameMetrics';
import { formatNamePreferencesSummary } from '../../../lib/preferenceLabels';
import { supabase } from '../../../lib/supabase';
import { BabyName } from '../../../lib/types';
import { colors, spacing, typography } from '../../../lib/theme';

export default function SwipeScreen() {
  const { session, couple, profile } = useAuth();
  const [names, setNames] = useState<BabyName[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const topCardRef = useRef<SwipeCardRef>(null);

  const isPaired = couple?.user2_id != null;

  const loadNames = useCallback(async () => {
    if (!session?.user || !profile?.preferred_gender) return;

    setLoading(true);
    try {
      const filter = profileToNameFilter(profile);
      let query = supabase.from('names').select('*').order('name');
      if (filter) {
        query = applyNameFilterToQuery(query, filter);
      }

      const { data: allNames } = await query;

      const { data: swiped } = await supabase
        .from('swipes')
        .select('name_id')
        .eq('user_id', session.user.id);

      const swipedIds = new Set(swiped?.map((s) => s.name_id) ?? []);
      const remaining = (allNames ?? []).filter((n) => !swipedIds.has(n.id));
      setNames(remaining);
      setCurrentIndex(0);
    } finally {
      setLoading(false);
    }
  }, [session, profile]);

  useFocusEffect(
    useCallback(() => {
      loadNames();
    }, [loadNames]),
  );

  const handleSwipe = useCallback(
    async (liked: boolean) => {
      const currentName = names[currentIndex];
      if (!currentName || !session?.user) return;

      setCurrentIndex((prev) => prev + 1);

      await supabase.from('swipes').upsert(
        {
          user_id: session.user.id,
          name_id: currentName.id,
          liked,
        },
        { onConflict: 'user_id,name_id' },
      );
    },
    [names, currentIndex, session],
  );

  const resetSwipes = useCallback(async () => {
    if (!session?.user || !profile?.preferred_gender) return;

    setLoading(true);
    try {
      const { error } = await supabase.from('swipes').delete().eq('user_id', session.user.id);
      if (error) throw error;
      await loadNames();
    } finally {
      setLoading(false);
    }
  }, [session, profile, loadNames]);

  const handleReset = useCallback(() => {
    confirm(
      'スワイプをやり直しますか？',
      isPaired
        ? 'スワイプ履歴をリセットします。好みやマッチの内容も更新されます。'
        : 'スワイプ履歴をリセットして、最初からやり直します。',
      resetSwipes,
      { confirmLabel: 'やり直す' },
    );
  }, [isPaired, resetSwipes]);

  if (!session) {
    return <Redirect href="/(auth)/login" />;
  }

  if (!profile?.preferred_gender) {
    return <Redirect href="/onboarding" />;
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const remaining = names.length - currentIndex;
  const visibleCards = names.slice(currentIndex, currentIndex + 2);
  const currentName = names[currentIndex];
  const noNamesMatchFilter = names.length === 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerMain}>
          <Text style={styles.title}>名前を選ぶ</Text>
          <Text style={styles.filterHint}>{formatNamePreferencesSummary(profile)}</Text>
          {currentName && (
            <Text style={styles.strokeHint}>
              この名前は {formatStrokeCount(currentName.stroke_count)}
            </Text>
          )}
        </View>
        <Text style={styles.counter}>残り {remaining} 件</Text>
      </View>

      {noNamesMatchFilter ? (
        <View style={styles.center}>
          <Text style={styles.doneEmoji}>…</Text>
          <Text style={styles.doneTitle}>条件に合う名前がありません</Text>
          <Text style={styles.doneText}>
            設定から画数や音数を変更してみてください。
          </Text>
          <Button
            title="条件を変更する"
            onPress={() => router.push('/(main)/preferences')}
            variant="secondary"
            style={styles.reloadButton}
          />
        </View>
      ) : remaining === 0 ? (
        <View style={styles.center}>
          <Text style={styles.doneEmoji}>✓</Text>
          <Text style={styles.doneTitle}>すべてスワイプしました</Text>
          <Text style={styles.doneText}>
            {isPaired
              ? '「好み」タブで、ふたりの好みが重なった名前を確認できます'
              : '「好み」タブで、あなたの好みの傾向を確認できます。ペアを設定するとマッチも表示されます'}
          </Text>
          <Button
            title="もう一度スワイプする"
            onPress={handleReset}
            variant="secondary"
            style={styles.reloadButton}
          />
        </View>
      ) : (
        <>
          <View style={styles.cardStack}>
            {visibleCards
              .slice()
              .reverse()
              .map((name, i, arr) => (
                <SwipeCard
                  ref={i === arr.length - 1 ? topCardRef : undefined}
                  key={name.id}
                  name={name}
                  onSwipe={handleSwipe}
                  isTop={i === arr.length - 1}
                />
              ))}
          </View>

          <View style={styles.actions}>
            <Button
              icon={
                <View style={styles.actionIconWrap}>
                  <MaterialCommunityIcons name="thumb-down" size={28} color="#fff" />
                </View>
              }
              onPress={() => topCardRef.current?.swipe(false)}
              variant="dislike"
            />
            <Button
              icon={
                <View style={styles.actionIconWrap}>
                  <MaterialCommunityIcons name="thumb-up" size={28} color="#fff" />
                </View>
              }
              onPress={() => topCardRef.current?.swipe(true)}
              variant="like"
            />
          </View>
        </>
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
    paddingBottom: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerMain: {
    flex: 1,
    paddingRight: spacing.md,
  },
  title: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 28,
    color: colors.text,
    letterSpacing: 4,
  },
  filterHint: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    fontWeight: '500',
  },
  strokeHint: {
    ...typography.caption,
    color: colors.primary,
    marginTop: spacing.xs,
    fontWeight: '600',
  },
  counter: {
    ...typography.caption,
    color: colors.textMuted,
  },
  cardStack: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xxl,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    paddingTop: spacing.md,
  },
  actionIconWrap: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  doneEmoji: {
    fontSize: 48,
    color: colors.like,
    marginBottom: spacing.md,
  },
  doneTitle: {
    ...typography.title,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  doneText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing.lg,
  },
  reloadButton: {
    minWidth: 200,
  },
});
