import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect } from 'expo-router';
import { NamePreferencesForm } from '../../../components/NamePreferencesForm';
import { SwipeCard, SwipeCardRef } from '../../../components/SwipeCard';
import { SwipeTutorialOverlay } from '../../../components/SwipeTutorialOverlay';
import {
  SwipeSessionMenu,
  SwipeStartMode,
} from '../../../components/SwipeSessionMenu';
import { Button } from '../../../components/ui/Button';
import { useAuth } from '../../../contexts/AuthContext';
import {
  applyNameFilterToQuery,
  filterNames,
  profileToNameFilter,
  profileToNamePreferences,
} from '../../../lib/nameFilters';
import { formatStrokeCount } from '../../../lib/nameMetrics';
import { formatNamePreferencesSummary } from '../../../lib/preferenceLabels';
import { hasSeenSwipeTutorial, markSwipeTutorialSeen } from '../../../lib/swipeTutorial';
import {
  countGuestSwipes,
  getGuestSwipes,
  upsertGuestSwipe,
} from '../../../lib/guestStorage';
import { supabase } from '../../../lib/supabase';
import { BabyName, NamePreferences } from '../../../lib/types';
import { colors, spacing, typography } from '../../../lib/theme';

type Phase = 'menu' | 'prefs' | 'loading' | 'swiping';

export default function SwipeScreen() {
  const { session, couple, profile, isGuest, updateNamePreferences } = useAuth();
  const [phase, setPhase] = useState<Phase>('loading');
  const [names, setNames] = useState<BabyName[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [bootstrapped, setBootstrapped] = useState(false);
  const [hasSwipeHistory, setHasSwipeHistory] = useState(false);
  const [tutorialActive, setTutorialActive] = useState(false);
  const topCardRef = useRef<SwipeCardRef>(null);
  const tutorialStartedRef = useRef(false);
  const tutorialSkippedRef = useRef(false);

  const isPaired = couple?.user2_id != null;

  const countUserSwipes = useCallback(async () => {
    if (isGuest) return countGuestSwipes();
    if (!session?.user) return 0;
    const { count, error } = await supabase
      .from('swipes')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', session.user.id);
    if (error) throw error;
    return count ?? 0;
  }, [session, isGuest]);

  const loadDeck = useCallback(
    async (prefsOverride?: NamePreferences) => {
      const prefsSource = prefsOverride ?? profile;
      if (!prefsSource?.preferred_gender) return;
      if (!isGuest && !session?.user) return;

      setPhase('loading');
      try {
        const filter = profileToNameFilter(prefsSource);
        let query = supabase.from('names').select('*').order('name');
        if (filter) {
          query = applyNameFilterToQuery(query, filter);
        }

        const { data: allNames } = await query;

        let swipedIds: Set<string>;
        if (isGuest) {
          const guestSwipes = await getGuestSwipes();
          swipedIds = new Set(guestSwipes.map((s) => s.name_id));
        } else {
          const { data: swiped } = await supabase
            .from('swipes')
            .select('name_id')
            .eq('user_id', session!.user.id);
          swipedIds = new Set(swiped?.map((s) => s.name_id) ?? []);
        }

        const filtered = filter
          ? filterNames((allNames ?? []) as BabyName[], filter)
          : ((allNames ?? []) as BabyName[]);
        const remaining = filtered.filter((n) => !swipedIds.has(n.id));
        setNames(remaining);
        setCurrentIndex(0);
        setPhase('swiping');
      } catch {
        setNames([]);
        setCurrentIndex(0);
        setPhase('menu');
      }
    },
    [session, profile, isGuest],
  );

  /** スワイプ履歴が1件もなければメニューを出さず直接デッキへ */
  const goToMenuOrFreshStart = useCallback(async () => {
    setNames([]);
    setCurrentIndex(0);
    setPhase('loading');
    try {
      const swipeCount = await countUserSwipes();
      if (swipeCount === 0) {
        setHasSwipeHistory(false);
        await loadDeck();
        return;
      }
      setHasSwipeHistory(true);
      setPhase('menu');
    } catch {
      setPhase('menu');
    }
  }, [countUserSwipes, loadDeck]);

  useEffect(() => {
    if ((!session && !isGuest) || !profile?.preferred_gender || bootstrapped) return;

    let cancelled = false;
    void (async () => {
      try {
        const swipeCount = await countUserSwipes();
        if (cancelled) return;
        if (swipeCount === 0) {
          setHasSwipeHistory(false);
          await loadDeck();
        } else {
          setHasSwipeHistory(true);
          setPhase('menu');
        }
      } catch {
        if (!cancelled) setPhase('menu');
      } finally {
        if (!cancelled) setBootstrapped(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [session, isGuest, profile, bootstrapped, countUserSwipes, loadDeck]);

  const dismissTutorial = useCallback(async () => {
    if (tutorialSkippedRef.current) return;
    tutorialSkippedRef.current = true;
    topCardRef.current?.cancelDemo();
    await markSwipeTutorialSeen();
    setTutorialActive(false);
  }, []);

  useEffect(() => {
    if (phase !== 'swiping' || names.length === 0 || currentIndex >= names.length) return;
    if (tutorialStartedRef.current) return;

    let cancelled = false;

    void (async () => {
      try {
        const [seen, swipeCount] = await Promise.all([
          hasSeenSwipeTutorial(),
          countUserSwipes(),
        ]);
        if (cancelled || seen || swipeCount > 0) return;

        tutorialStartedRef.current = true;
        setTutorialActive(true);

        await new Promise((resolve) => setTimeout(resolve, 480));
        if (cancelled || tutorialSkippedRef.current) return;

        await topCardRef.current?.playDemo();
        if (cancelled || tutorialSkippedRef.current) return;

        await markSwipeTutorialSeen();
        if (!cancelled && !tutorialSkippedRef.current) setTutorialActive(false);
      } catch {
        if (!cancelled) setTutorialActive(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [phase, names.length, currentIndex, countUserSwipes]);

  const startContinue = useCallback(() => {
    void loadDeck();
  }, [loadDeck]);

  const handleSelectMode = useCallback(
    (mode: SwipeStartMode) => {
      if (mode === 'continue') {
        startContinue();
        return;
      }
      setPhase('prefs');
    },
    [startContinue],
  );

  const handlePrefsSubmit = useCallback(
    async (prefs: NamePreferences) => {
      await updateNamePreferences(prefs);
      await loadDeck(prefs);
    },
    [updateNamePreferences, loadDeck],
  );

  const handleSwipe = useCallback(
    async (liked: boolean) => {
      const currentName = names[currentIndex];
      if (!currentName) return;
      if (!isGuest && !session?.user) return;

      setCurrentIndex((prev) => prev + 1);
      setHasSwipeHistory(true);

      if (isGuest) {
        await upsertGuestSwipe(currentName.id, liked);
        return;
      }

      await supabase.from('swipes').upsert(
        {
          user_id: session!.user.id,
          name_id: currentName.id,
          liked,
        },
        { onConflict: 'user_id,name_id' },
      );
    },
    [names, currentIndex, session, isGuest],
  );

  const backToMenu = useCallback(() => {
    void goToMenuOrFreshStart();
  }, [goToMenuOrFreshStart]);

  if (!session && !isGuest) {
    return <Redirect href="/(auth)/login" />;
  }

  if (!profile?.preferred_gender) {
    return <Redirect href="/onboarding" />;
  }

  const remaining = names.length - currentIndex;
  const visibleCards = names.slice(currentIndex, currentIndex + 2);
  const currentName = names[currentIndex];
  const noNamesMatchFilter = phase === 'swiping' && names.length === 0;
  const finishedDeck = phase === 'swiping' && names.length > 0 && remaining === 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerMain}>
          <Text style={styles.title}>名前を選ぶ</Text>
          {phase === 'swiping' && (
            <>
              <Text style={styles.filterHint}>{formatNamePreferencesSummary(profile)}</Text>
              {currentName && (
                <Text style={styles.strokeHint}>
                  この名前は {formatStrokeCount(currentName.stroke_count)}
                </Text>
              )}
            </>
          )}
          {phase === 'prefs' && (
            <Text style={styles.filterHint}>条件を変えて、未スワイプの名前から続けます</Text>
          )}
        </View>
        {phase === 'swiping' && !noNamesMatchFilter && !finishedDeck && (
          <Text style={styles.counter}>残り {remaining} 件</Text>
        )}
      </View>

      {phase === 'menu' && (
        <SwipeSessionMenu
          preferencesSummary={formatNamePreferencesSummary(profile)}
          onSelect={handleSelectMode}
        />
      )}

      {phase === 'prefs' && (
        <ScrollView
          contentContainerStyle={styles.prefsScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Button
            title="← 戻る"
            onPress={backToMenu}
            variant="ghost"
            style={styles.backButton}
          />
          <NamePreferencesForm
            initial={profileToNamePreferences(profile)}
            submitLabel="この条件で始める"
            onSubmit={handlePrefsSubmit}
          />
        </ScrollView>
      )}

      {phase === 'loading' && (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      )}

      {phase === 'swiping' && noNamesMatchFilter && (
        <View style={styles.center}>
          <Text style={styles.doneEmoji}>…</Text>
          <Text style={styles.doneTitle}>スワイプできる名前がありません</Text>
          <Text style={styles.doneText}>
            条件に合う名前がないか、すべてスワイプ済みです。条件を変えるか、好みタブから記録をリセットしてください。
          </Text>
          <Button
            title={hasSwipeHistory ? 'はじめる方法を選ぶ' : '条件を変更する'}
            onPress={() => {
              if (hasSwipeHistory) {
                backToMenu();
                return;
              }
              setPhase('prefs');
            }}
            variant="secondary"
            style={styles.reloadButton}
          />
        </View>
      )}

      {phase === 'swiping' && finishedDeck && (
        <View style={styles.center}>
          <Text style={styles.doneEmoji}>✓</Text>
          <Text style={styles.doneTitle}>すべてスワイプしました</Text>
          <Text style={styles.doneText}>
            {isPaired
              ? '「好み」タブで、ふたりの好みが重なった名前を確認できます'
              : isGuest
                ? '「好み」タブで、あなたの好みの傾向を確認できます。アカウントを作成するとデータを保存できます'
                : '「好み」タブで、あなたの好みの傾向を確認できます。ペアを設定するとマッチも表示されます'}
          </Text>
          <Button
            title="はじめる方法を選ぶ"
            onPress={backToMenu}
            variant="secondary"
            style={styles.reloadButton}
          />
        </View>
      )}

      {phase === 'swiping' && !noNamesMatchFilter && !finishedDeck && (
        <>
          {hasSwipeHistory ? (
            <View style={styles.menuLinkRow}>
              <Button
                title="メニューに戻る"
                onPress={backToMenu}
                variant="ghost"
                style={styles.menuLink}
              />
            </View>
          ) : null}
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
            <SwipeTutorialOverlay visible={tutorialActive} onSkip={() => void dismissTutorial()} />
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
              disabled={tutorialActive}
            />
            <Button
              icon={
                <View style={styles.actionIconWrap}>
                  <MaterialCommunityIcons name="thumb-up" size={28} color="#fff" />
                </View>
              }
              onPress={() => topCardRef.current?.swipe(true)}
              variant="like"
              disabled={tutorialActive}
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
  prefsScroll: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 0,
    minHeight: 40,
  },
  menuLinkRow: {
    paddingHorizontal: spacing.lg,
    alignItems: 'flex-start',
  },
  menuLink: {
    alignSelf: 'flex-start',
    paddingHorizontal: 0,
    minHeight: 36,
    paddingVertical: 4,
  },
  cardStack: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
    position: 'relative',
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
