import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors, radius, spacing, typography } from '../lib/theme';

interface SwipeTutorialOverlayProps {
  visible: boolean;
  onSkip: () => void;
}

export function SwipeTutorialOverlay({ visible, onSkip }: SwipeTutorialOverlayProps) {
  const opacity = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (!visible) {
      opacity.value = withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) });
      return;
    }

    opacity.value = withTiming(1, { duration: 360, easing: Easing.out(Easing.cubic) });
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.04, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [opacity, pulse, visible]);

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const hintStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: pulse.value }],
  }));

  if (!visible) {
    return null;
  }

  return (
    <Animated.View style={[styles.scrim, scrimStyle]} pointerEvents="auto">
      <Pressable
        onPress={onSkip}
        style={({ pressed }) => [styles.skipButton, pressed && styles.skipButtonPressed]}
        hitSlop={8}
      >
        <Text style={styles.skipLabel}>スキップ</Text>
      </Pressable>

      <View style={styles.sideHintLeft}>
        <MaterialCommunityIcons name="arrow-left" size={22} color="#fff" />
        <Text style={styles.sideHintText}>イマイチ</Text>
      </View>

      <View style={styles.sideHintRight}>
        <Text style={styles.sideHintText}>好き</Text>
        <MaterialCommunityIcons name="arrow-right" size={22} color="#fff" />
      </View>

      <Animated.View style={[styles.bottomHint, hintStyle]}>
        <MaterialCommunityIcons name="gesture-swipe-horizontal" size={20} color="#fff" />
        <Text style={styles.bottomHintText}>左右にスワイプして名前を選びましょう</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.overlay,
    borderRadius: radius.lg,
    zIndex: 20,
    justifyContent: 'center',
  },
  skipButton: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    zIndex: 30,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
  },
  skipButtonPressed: {
    opacity: 0.85,
  },
  skipLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  sideHintLeft: {
    position: 'absolute',
    left: spacing.md,
    top: '42%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: 'rgba(201, 123, 123, 0.92)',
  },
  sideHintRight: {
    position: 'absolute',
    right: spacing.md,
    top: '42%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: 'rgba(90, 143, 110, 0.92)',
  },
  sideHintText: {
    fontFamily: 'NotoSansJP_500Medium',
    fontSize: 15,
    color: '#fff',
    letterSpacing: 1,
  },
  bottomHint: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: 'rgba(44, 40, 37, 0.72)',
  },
  bottomHintText: {
    ...typography.caption,
    color: '#fff',
    fontWeight: '600',
    letterSpacing: 0.5,
  },
});
