import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { colors, radius, spacing, typography } from '../lib/theme';

const loginHero = require('../assets/login-hero.png');

const AnimatedImage = Animated.createAnimatedComponent(Image);

interface LoginHeroProps {
  height: number;
  style?: ViewStyle;
}

export function LoginHero({ height, style }: LoginHeroProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, {
        duration: 14000,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    );
  }, [progress]);

  const imageStyle = useAnimatedStyle(() => {
    const t = progress.value;
    return {
      transform: [
        { scale: 1.08 + t * 0.1 },
        { translateX: -12 + t * 24 },
        { translateY: -8 + t * 14 },
      ],
    };
  });

  return (
    <View style={[styles.hero, { height }, style]}>
      <AnimatedImage
        source={loginHero}
        style={[styles.image, imageStyle]}
        resizeMode="cover"
      />

      <LinearGradient
        colors={[
          'rgba(44,40,37,0.42)',
          'rgba(44,40,37,0.18)',
          'rgba(250,248,245,0.55)',
          'rgba(250,248,245,0.95)',
          '#FAF8F5',
        ]}
        locations={[0, 0.28, 0.62, 0.88, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <SafeAreaView edges={['top']} style={styles.heroSafe}>
        <View style={styles.brandBlock}>
          <View style={styles.brandCard}>
            <View style={styles.brandCardFill} />
            <Text style={styles.logo}>名付け</Text>
            <Text style={styles.tagline}>ふたりで、大切な名前を。</Text>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#2C2825',
  },
  image: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  heroSafe: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  brandBlock: {
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
  },
  brandCard: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.lg,
    overflow: 'hidden',
    minWidth: 220,
  },
  brandCardFill: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.primary + '80',
  },
  logo: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 42,
    color: '#FFFFFF',
    letterSpacing: 14,
  },
  tagline: {
    ...typography.subtitle,
    color: 'rgba(255,255,255,0.92)',
    marginTop: spacing.xs,
    letterSpacing: 2,
  },
});
