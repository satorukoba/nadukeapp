import React, { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { BabyName } from '../lib/types';
import { GENDER_LABELS } from '../lib/names';
import { formatSoundCount, formatStrokeCount, formatKanjiCount } from '../lib/nameMetrics';
import { colors, radius, spacing, typography } from '../lib/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH - 48;
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.25;
const EXIT_DURATION = 420;
const DEMO_SWIPE = SWIPE_THRESHOLD * 0.88;

export interface SwipeCardRef {
  swipe: (liked: boolean) => void;
  playDemo: () => Promise<void>;
  cancelDemo: () => void;
}

interface SwipeCardProps {
  name: BabyName;
  onSwipe: (liked: boolean) => void;
  isTop: boolean;
}

export const SwipeCard = forwardRef<SwipeCardRef, SwipeCardProps>(function SwipeCard(
  { name, onSwipe, isTop },
  ref,
) {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const isExiting = useSharedValue(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const demoResolveRef = useRef<(() => void) | null>(null);

  const handleSwipeComplete = useCallback(
    (liked: boolean) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      onSwipe(liked);
    },
    [onSwipe],
  );

  const flyAway = useCallback(
    (liked: boolean) => {
      if (isExiting.value) return;
      isExiting.value = true;

      const targetX = liked ? SCREEN_WIDTH * 1.3 : -SCREEN_WIDTH * 1.3;

      translateX.value = withTiming(
        targetX,
        { duration: EXIT_DURATION, easing: Easing.out(Easing.cubic) },
        (finished) => {
          if (finished) {
            runOnJS(handleSwipeComplete)(liked);
          }
        },
      );
    },
    [handleSwipeComplete, isExiting, translateX],
  );

  const finishDemo = useCallback(() => {
    setDemoRunning(false);
    demoResolveRef.current?.();
    demoResolveRef.current = null;
  }, []);

  const cancelDemo = useCallback(() => {
    if (!demoRunning) return;

    cancelAnimation(translateX);
    cancelAnimation(translateY);
    translateX.value = withSpring(0, { damping: 18, stiffness: 190 });
    translateY.value = withSpring(0, { damping: 18, stiffness: 190 });
    finishDemo();
  }, [demoRunning, finishDemo, translateX, translateY]);

  const playDemo = useCallback((): Promise<void> => {
    if (isExiting.value || demoRunning) {
      return Promise.resolve();
    }

    setDemoRunning(true);
    translateY.value = 0;

    return new Promise<void>((resolve) => {
      demoResolveRef.current = resolve;

      const complete = () => {
        finishDemo();
      };

      const nudgeRight = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      };

      const nudgeLeft = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      };

      runOnJS(nudgeRight)();

      translateX.value = withSequence(
        withTiming(DEMO_SWIPE, { duration: 520, easing: Easing.out(Easing.cubic) }),
        withDelay(560, withTiming(DEMO_SWIPE, { duration: 0 })),
        withSpring(0, { damping: 18, stiffness: 190 }),
        withDelay(380, withTiming(0, { duration: 0 }, (finished) => {
          if (finished) {
            runOnJS(nudgeLeft)();
          }
        })),
        withTiming(-DEMO_SWIPE, { duration: 520, easing: Easing.out(Easing.cubic) }),
        withDelay(560, withTiming(-DEMO_SWIPE, { duration: 0 })),
        withSpring(0, { damping: 18, stiffness: 190 }, (finished) => {
          if (finished) {
            runOnJS(complete)();
          }
        }),
      );
    });
  }, [demoRunning, finishDemo, isExiting, translateX, translateY]);

  useImperativeHandle(ref, () => ({
    swipe: flyAway,
    playDemo,
    cancelDemo,
  }));

  const pan = Gesture.Pan()
    .enabled(isTop && !demoRunning)
    .onUpdate((event) => {
      if (isExiting.value) return;
      translateX.value = event.translationX;
      translateY.value = event.translationY * 0.3;
    })
    .onEnd((event) => {
      if (isExiting.value) return;

      if (event.translationX > SWIPE_THRESHOLD) {
        runOnJS(flyAway)(true);
      } else if (event.translationX < -SWIPE_THRESHOLD) {
        runOnJS(flyAway)(false);
      } else {
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
      }
    });

  const cardStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      Math.abs(translateX.value),
      [0, SWIPE_THRESHOLD, SCREEN_WIDTH * 0.7, SCREEN_WIDTH * 1.3],
      [1, 1, 0.6, 0],
      Extrapolation.CLAMP,
    ),
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      {
        rotate: `${interpolate(translateX.value, [-SCREEN_WIDTH, 0, SCREEN_WIDTH], [-14, 0, 14])}deg`,
      },
    ],
  }));

  const likeOverlayStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [0, SWIPE_THRESHOLD * 0.4, SWIPE_THRESHOLD], [0, 0.15, 0.45], Extrapolation.CLAMP),
  }));

  const dislikeOverlayStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [-SWIPE_THRESHOLD, -SWIPE_THRESHOLD * 0.4, 0], [0.45, 0.15, 0], Extrapolation.CLAMP),
  }));

  const likeStampStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [0, SWIPE_THRESHOLD * 0.5, SWIPE_THRESHOLD], [0, 0.6, 1], Extrapolation.CLAMP),
    transform: [
      { scale: interpolate(translateX.value, [0, SWIPE_THRESHOLD], [0.4, 1.15], Extrapolation.CLAMP) },
      { rotate: '-12deg' },
    ],
  }));

  const dislikeStampStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [-SWIPE_THRESHOLD, -SWIPE_THRESHOLD * 0.5, 0], [1, 0.6, 0], Extrapolation.CLAMP),
    transform: [
      { scale: interpolate(translateX.value, [-SWIPE_THRESHOLD, 0], [1.15, 0.4], Extrapolation.CLAMP) },
      { rotate: '12deg' },
    ],
  }));

  const genderColor =
    name.gender === 'boy' ? '#7BA4C4' : name.gender === 'girl' ? '#C47B9A' : colors.primaryLight;

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.card, cardStyle, !isTop && styles.cardBehind]}>
        <LinearGradient colors={['#FFFFFF', '#FAF8F5']} style={styles.gradient}>
          <Animated.View style={[styles.likeOverlay, likeOverlayStyle]} pointerEvents="none" />
          <Animated.View style={[styles.dislikeOverlay, dislikeOverlayStyle]} pointerEvents="none" />

          <Animated.View style={[styles.stamp, styles.likeStamp, likeStampStyle]} pointerEvents="none">
            <View style={styles.stampIconCircle}>
              <MaterialCommunityIcons name="thumb-up" size={36} color="#fff" />
            </View>
            <Text style={styles.likeStampLabel}>GOOD</Text>
          </Animated.View>

          <Animated.View style={[styles.stamp, styles.dislikeStamp, dislikeStampStyle]} pointerEvents="none">
            <View style={[styles.stampIconCircle, styles.dislikeIconCircle]}>
              <MaterialCommunityIcons name="thumb-down" size={36} color="#fff" />
            </View>
            <Text style={styles.dislikeStampLabel}>NOPE</Text>
          </Animated.View>

          <View style={[styles.genderBadge, { backgroundColor: genderColor + '20' }]}>
            <Text style={[styles.genderText, { color: genderColor }]}>
              {GENDER_LABELS[name.gender]}
            </Text>
          </View>

          <View style={styles.nameContainer}>
            <Text style={styles.nameKanji}>{name.name}</Text>
            <Text style={styles.nameReading}>{name.reading}</Text>
          </View>

          <View style={styles.metricsBox}>
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>画数</Text>
              <Text style={styles.metricValue}>{formatStrokeCount(name.stroke_count)}</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>音数</Text>
              <Text style={styles.metricValue}>{formatSoundCount(name.sound_count)}</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>字数</Text>
              <Text style={styles.metricValue}>{formatKanjiCount(name.kanji_count)}</Text>
            </View>
          </View>

          <View style={styles.hint}>
            <MaterialCommunityIcons name="gesture-swipe-horizontal" size={18} color={colors.textMuted} />
            <Text style={styles.hintText}>スワイプして選ぶ</Text>
          </View>
        </LinearGradient>
      </Animated.View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    width: CARD_WIDTH,
    height: CARD_WIDTH * 1.35,
    borderRadius: radius.lg,
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 8,
  },
  cardBehind: {
    transform: [{ scale: 0.95 }],
    opacity: 0.6,
  },
  gradient: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  likeOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.like,
    borderRadius: radius.lg,
  },
  dislikeOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.dislike,
    borderRadius: radius.lg,
  },
  stamp: {
    position: 'absolute',
    top: 48,
    alignItems: 'center',
    zIndex: 10,
    gap: spacing.xs,
  },
  likeStamp: {
    left: 28,
  },
  dislikeStamp: {
    right: 28,
  },
  stampIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.like,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.like,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  dislikeIconCircle: {
    backgroundColor: colors.dislike,
    shadowColor: colors.dislike,
  },
  likeStampLabel: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.like,
    letterSpacing: 3,
  },
  dislikeStampLabel: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.dislike,
    letterSpacing: 3,
  },
  genderBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
    zIndex: 1,
  },
  genderText: {
    ...typography.caption,
    fontWeight: '600',
  },
  nameContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    zIndex: 1,
  },
  nameKanji: {
    ...typography.name,
    color: colors.text,
  },
  nameReading: {
    ...typography.subtitle,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    letterSpacing: 6,
  },
  metricsBox: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    zIndex: 1,
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
  },
  metricLabel: {
    ...typography.caption,
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  metricValue: {
    fontFamily: 'NotoSansJP_500Medium',
    fontSize: 20,
    color: colors.text,
    fontWeight: '600',
  },
  metricDivider: {
    width: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.sm,
    gap: spacing.xs,
    zIndex: 1,
  },
  hintText: {
    ...typography.caption,
    color: colors.textMuted,
  },
});
