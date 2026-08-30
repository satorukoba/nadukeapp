import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  getDailyClusterSeed,
  hashStringToSeed,
  layoutWordCluster,
  type ClusterWordInput,
  type ClusterWordLayout,
} from '../lib/wordCluster';
import { shareViewAsImage } from '../lib/clusterShare';
import { Gender, LikedName } from '../lib/types';
import { colors, radius, spacing, typography } from '../lib/theme';

const MAX_WORDS = 50;

const GIRL_PALETTE = [
  '#C47B9A',
  '#D89BB3',
  '#B56F8F',
  '#E2A8BE',
  '#A85D7E',
  '#CCA0B4',
  '#9E5F7C',
  '#E8B7C8',
  '#BA6E90',
  '#D4A0B5',
  '#F0C4D4',
  '#8F4F6E',
];

const BOY_PALETTE = [
  '#7BA4C4',
  '#6F92B0',
  '#8BB5D4',
  '#5A8FB0',
  '#9BC0D8',
  '#6A9BBF',
  '#4F7FA3',
  '#A3C7DC',
  '#7399B8',
  '#86ADCA',
  '#B8D4E8',
  '#3F6F94',
];

const UNISEX_PALETTE = [
  '#8B7355',
  '#A08A6E',
  '#C4A882',
  '#9C8B78',
  '#B59A7A',
  '#7A6A58',
];

interface NameWordClusterProps {
  likedNames: LikedName[];
  paired: boolean;
  userId: string;
}

function paletteForGender(gender: Gender): string[] {
  if (gender === 'girl') return GIRL_PALETTE;
  if (gender === 'boy') return BOY_PALETTE;
  return UNISEX_PALETTE;
}

function colorForWord(id: string, gender: Gender, seed: number): string {
  const palette = paletteForGender(gender);
  return palette[hashStringToSeed(`${seed}:${id}:color`) % palette.length];
}

export function NameWordCluster({ likedNames, paired, userId }: NameWordClusterProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [seed, setSeed] = useState<number | null>(null);
  const [layout, setLayout] = useState<ClusterWordLayout[]>([]);
  const [layouting, setLayouting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState('');
  const captureRefView = useRef<View>(null);

  const clusterWidth = Math.min(windowWidth - spacing.lg * 2, 420);
  const clusterHeight = Math.min(Math.round(windowHeight * 0.42), 340);

  useEffect(() => {
    let cancelled = false;
    void getDailyClusterSeed(userId).then((value) => {
      if (!cancelled) setSeed(value);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const words = useMemo<ClusterWordInput[]>(() => {
    const matches = likedNames.filter((n) => n.is_match);
    const likesOnly = likedNames.filter((n) => !n.is_match);
    return [...matches, ...likesOnly].slice(0, MAX_WORDS).map((n) => ({
      id: n.id,
      text: n.name,
      isMatch: Boolean(n.is_match),
    }));
  }, [likedNames]);

  const nameById = useMemo(() => {
    return new Map(likedNames.map((n) => [n.id, n]));
  }, [likedNames]);

  useEffect(() => {
    if (seed == null || words.length === 0) {
      setLayout([]);
      return;
    }

    let cancelled = false;
    setLayouting(true);
    void layoutWordCluster(words, {
      width: clusterWidth,
      height: clusterHeight,
      seed,
      paired,
    }).then((next) => {
      if (!cancelled) {
        setLayout(next);
        setLayouting(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [seed, words, clusterWidth, clusterHeight, paired]);

  const handleShare = useCallback(async () => {
    if (sharing || layout.length === 0) return;
    setShareError('');
    setSharing(true);
    try {
      await shareViewAsImage(captureRefView, {
        dialogTitle: '好きな名前のワードクラウド',
      });
    } catch (e) {
      setShareError(e instanceof Error ? e.message : '共有に失敗しました');
    } finally {
      setSharing(false);
    }
  }, [sharing, layout.length]);

  if (likedNames.length === 0) {
    return null;
  }

  const showLoading = seed == null || layouting;

  return (
    <View style={styles.wrap}>
      <View
        ref={captureRefView}
        collapsable={false}
        style={[styles.canvas, { width: clusterWidth, height: clusterHeight }]}
      >
        {showLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <>
            <Text style={styles.brandMark} pointerEvents="none">
              名付け
            </Text>
            {layout.map((word) => {
              const source = nameById.get(word.id);
              const gender = source?.gender ?? 'unisex';
              const color = colorForWord(word.id, gender, seed!);
              const bold = word.weight > 0.55 || word.isMatch;
              return (
                <Text
                  key={word.id}
                  numberOfLines={1}
                  style={[
                    styles.word,
                    {
                      left: word.x,
                      top: word.y,
                      fontSize: word.fontSize,
                      color,
                      fontFamily: bold ? 'NotoSansJP_500Medium' : 'NotoSansJP_300Light',
                      fontWeight: bold ? '600' : '400',
                      opacity: 0.88 + word.weight * 0.12,
                    },
                  ]}
                >
                  {word.text}
                </Text>
              );
            })}
          </>
        )}
      </View>

      <Pressable
        onPress={() => void handleShare()}
        disabled={sharing || showLoading || layout.length === 0}
        style={({ pressed }) => [
          styles.shareButton,
          (sharing || showLoading || layout.length === 0) && styles.shareButtonDisabled,
          pressed && styles.shareButtonPressed,
        ]}
      >
        {sharing ? (
          <ActivityIndicator color={colors.primary} size="small" />
        ) : (
          <>
            <MaterialCommunityIcons name="share-variant" size={18} color={colors.primary} />
            <Text style={styles.shareLabel}>画像で共有</Text>
          </>
        )}
      </Pressable>
      {shareError ? <Text style={styles.shareError}>{shareError}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
    alignItems: 'center',
  },
  canvas: {
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    position: 'relative',
  },
  brandMark: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.md,
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 11,
    color: colors.textMuted,
    letterSpacing: 2,
    opacity: 0.55,
    zIndex: 2,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  word: {
    position: 'absolute',
    letterSpacing: 0.5,
  },
  shareButton: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    minHeight: 40,
  },
  shareButtonPressed: {
    opacity: 0.88,
  },
  shareButtonDisabled: {
    opacity: 0.5,
  },
  shareLabel: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  shareError: {
    ...typography.caption,
    color: colors.dislike,
    textAlign: 'center',
  },
});
