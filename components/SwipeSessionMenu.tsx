import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '../lib/theme';

export type SwipeStartMode = 'continue' | 'changePrefs';

interface SwipeSessionMenuProps {
  preferencesSummary: string;
  onSelect: (mode: SwipeStartMode) => void;
}

const OPTIONS: {
  mode: SwipeStartMode;
  title: string;
  description: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  accent: string;
  accentSoft: string;
  primary?: boolean;
}[] = [
  {
    mode: 'continue',
    title: '続きから',
    description: '保存した条件のまま、未スワイプの名前から続けます',
    icon: 'play-outline',
    accent: colors.primary,
    accentSoft: '#EFE8DF',
    primary: true,
  },
  {
    mode: 'changePrefs',
    title: '条件を変えて',
    description: '条件を変更し、まだ見ていない名前だけを続けます',
    icon: 'tune-variant',
    accent: '#6E7F6B',
    accentSoft: '#E8EEE7',
  },
];

export function SwipeSessionMenu({ preferencesSummary, onSelect }: SwipeSessionMenuProps) {
  return (
    <View style={styles.container}>
      <View style={styles.summaryCard}>
        <View style={styles.summaryIconWrap}>
          <MaterialCommunityIcons name="filter-variant" size={18} color={colors.primary} />
        </View>
        <View style={styles.summaryCopy}>
          <Text style={styles.summaryLabel}>いまの条件</Text>
          <Text style={styles.summary}>{preferencesSummary}</Text>
        </View>
      </View>

      <View style={styles.options}>
        {OPTIONS.map((option) => (
          <Pressable
            key={option.mode}
            onPress={() => onSelect(option.mode)}
            style={({ pressed }) => [
              styles.optionCard,
              option.primary && styles.optionCardPrimary,
              pressed && styles.optionCardPressed,
            ]}
          >
            <View style={[styles.iconCircle, { backgroundColor: option.accentSoft }]}>
              <MaterialCommunityIcons name={option.icon} size={22} color={option.accent} />
            </View>

            <View style={styles.optionBody}>
              <Text style={styles.optionTitle}>{option.title}</Text>
              <Text style={styles.optionDescription}>{option.description}</Text>
            </View>

            <MaterialCommunityIcons
              name="chevron-right"
              size={22}
              color={colors.textMuted}
              style={styles.chevron}
            />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EFE8DF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  summaryCopy: {
    flex: 1,
    gap: 4,
  },
  summaryLabel: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '600',
  },
  summary: {
    ...typography.body,
    color: colors.text,
    lineHeight: 22,
  },
  options: {
    gap: spacing.sm,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },
  optionCardPrimary: {
    borderColor: colors.primaryLight,
    backgroundColor: '#FFFCF8',
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 2,
  },
  optionCardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.985 }],
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionBody: {
    flex: 1,
    gap: 4,
  },
  optionTitle: {
    ...typography.subtitle,
    fontWeight: '600',
    color: colors.text,
  },
  optionDescription: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  chevron: {
    marginLeft: spacing.xs,
  },
});
