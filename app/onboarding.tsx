import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageStyle,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useAuth } from '../contexts/AuthContext';
import { PreferredGender } from '../lib/types';
import { colors, radius, spacing, typography } from '../lib/theme';

const girlImage = require('../assets/onboarding-girl.png');
const boyImage = require('../assets/onboarding-boy.png');

const GENDER_CARDS: {
  value: Exclude<PreferredGender, 'any'>;
  label: string;
  accent: string;
  image: number;
  imageStyle?: ImageStyle;
}[] = [
  {
    value: 'girl',
    label: '女の子',
    accent: '#C47B9A',
    image: girlImage,
  },
  {
    value: 'boy',
    label: '男の子',
    accent: '#7BA4C4',
    image: boyImage,
    // 横長写真の赤ちゃん（右寄り）がカード中央に来るようオフセット
    imageStyle: {
      width: '138%',
      height: '112%',
      left: '-32%',
      top: '-5%',
    },
  },
];

function FadeInBlock({
  index,
  children,
  style,
  dimmed = false,
}: {
  index: number;
  children: React.ReactNode;
  style?: object;
  dimmed?: boolean;
}) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(24);

  useEffect(() => {
    const delay = 420 + index * 320;
    opacity.value = withDelay(
      delay,
      withTiming(1, { duration: 1400, easing: Easing.out(Easing.cubic) }),
    );
    translateY.value = withDelay(
      delay,
      withTiming(0, { duration: 1400, easing: Easing.out(Easing.cubic) }),
    );
  }, [index, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value * (dimmed ? 0.55 : 1),
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}

function GenderCard({
  height,
  accent,
  image,
  imageStyle,
  label,
  selected,
  disabled,
  onPress,
}: {
  height: number;
  accent: string;
  image: number;
  imageStyle?: ImageStyle;
  label: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.card,
        { height, borderColor: accent + '55' },
        pressed && !disabled && styles.cardPressed,
        selected && { borderColor: accent, borderWidth: 2 },
      ]}
    >
      <Image
        source={image}
        style={[styles.cardImage, imageStyle]}
        resizeMode="cover"
      />
      <LinearGradient
        colors={['transparent', 'rgba(44,40,37,0.55)']}
        style={styles.cardScrim}
      />
      <View style={styles.cardLabelWrap}>
        {selected ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.cardLabel}>{label}</Text>
        )}
      </View>
    </Pressable>
  );
}

export default function OnboardingScreen() {
  const { session, profile, loading, isGuest, updateNamePreferences } = useAuth();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [saving, setSaving] = useState<PreferredGender | null>(null);
  const [error, setError] = useState('');

  if (!session && !isGuest) {
    return <Redirect href="/(auth)/login" />;
  }

  if (!loading && profile?.preferred_gender) {
    return <Redirect href="/(main)/(tabs)/swipe" />;
  }

  const cardHeight = Math.min(Math.round(windowHeight * 0.38), 300);
  const cardWidth = (windowWidth - spacing.lg * 2 - spacing.sm) / 2;

  const handleSelect = async (gender: PreferredGender) => {
    if (saving) return;
    setError('');
    setSaving(gender);
    try {
      await updateNamePreferences({
        preferred_gender: gender,
        preferred_stroke_count: null,
        preferred_sound_count: null,
        preferred_kanji_count: null,
        preferred_included_kanji: null,
      });
      router.replace('/(main)/(tabs)/swipe');
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存に失敗しました');
      setSaving(null);
    }
  };

  const isSaving = saving != null;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <LinearGradient colors={['#FAF8F5', '#F3EEE7']} style={styles.gradient}>
        <View style={styles.content}>
          <Animated.View
            entering={FadeInDown.duration(1100).delay(120).easing(Easing.out(Easing.cubic))}
            style={styles.header}
          >
            <Text style={styles.title}>赤ちゃんの性別は？</Text>
          </Animated.View>

          <View style={styles.cardsRow}>
            {GENDER_CARDS.map((card, index) => (
              <FadeInBlock
                key={card.value}
                index={index}
                style={{ width: cardWidth }}
                dimmed={isSaving && saving !== card.value}
              >
                <GenderCard
                  height={cardHeight}
                  accent={card.accent}
                  image={card.image}
                  imageStyle={card.imageStyle}
                  label={card.label}
                  selected={saving === card.value}
                  disabled={isSaving}
                  onPress={() => void handleSelect(card.value)}
                />
              </FadeInBlock>
            ))}
          </View>

          <FadeInBlock
            index={2}
            style={styles.anyWrap}
            dimmed={isSaving && saving !== 'any'}
          >
            <Pressable
              onPress={() => void handleSelect('any')}
              disabled={isSaving}
              style={({ pressed }) => [
                styles.anyButton,
                saving === 'any' && styles.anyButtonSelected,
                pressed && !isSaving && styles.anyButtonPressed,
              ]}
            >
              {saving === 'any' ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Text style={styles.anyLabel}>指定しない</Text>
              )}
            </Pressable>
          </FadeInBlock>

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  gradient: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    justifyContent: 'center',
    gap: spacing.lg,
  },
  header: {
    alignItems: 'center',
  },
  title: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 30,
    color: colors.text,
    letterSpacing: 3,
    textAlign: 'center',
  },
  cardsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
  },
  card: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    backgroundColor: colors.surface,
    width: '100%',
  },
  cardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.985 }],
  },
  cardImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  cardScrim: {
    ...StyleSheet.absoluteFill,
  },
  cardLabelWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
  },
  cardLabel: {
    fontFamily: 'NotoSansJP_500Medium',
    fontSize: 17,
    color: '#FFFFFF',
    letterSpacing: 2,
  },
  anyWrap: {
    alignItems: 'center',
  },
  anyButton: {
    minWidth: 200,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  anyButtonSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary + '12',
  },
  anyButtonPressed: {
    opacity: 0.9,
  },
  anyLabel: {
    ...typography.subtitle,
    color: colors.textSecondary,
    fontWeight: '500',
    letterSpacing: 1,
  },
  error: {
    ...typography.caption,
    color: colors.dislike,
    textAlign: 'center',
  },
});
