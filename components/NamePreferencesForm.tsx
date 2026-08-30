import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Select, SelectOption } from './ui/Select';
import { normalizeIncludedKanji } from '../lib/nameFilters';
import { fetchNameFilterOptions } from '../lib/nameFilterOptions';
import { formatSoundCount, formatStrokeCount } from '../lib/nameMetrics';
import {
  PREFERRED_GENDER_LABELS,
  PREFERRED_GENDER_OPTIONS,
  PREFERRED_KANJI_COUNT_LABELS,
} from '../lib/preferenceLabels';
import { NamePreferences, PreferredGender, PreferredKanjiCount } from '../lib/types';
import { colors, radius, spacing, typography } from '../lib/theme';

const NO_FILTER_OPTION = 'none' as const;

interface NamePreferencesFormProps {
  initial?: NamePreferences | null;
  onSubmit: (prefs: NamePreferences) => Promise<void>;
  submitLabel: string;
}

export function NamePreferencesForm({
  initial,
  onSubmit,
  submitLabel,
}: NamePreferencesFormProps) {
  const [gender, setGender] = useState<PreferredGender | null>(initial?.preferred_gender ?? null);
  const [strokeCount, setStrokeCount] = useState<number | null>(
    initial?.preferred_stroke_count ?? null,
  );
  const [soundCount, setSoundCount] = useState<number | null>(
    initial?.preferred_sound_count ?? null,
  );
  const [kanjiCount, setKanjiCount] = useState<PreferredKanjiCount | null>(
    initial?.preferred_kanji_count ?? null,
  );
  const [includedKanji, setIncludedKanji] = useState(
    initial?.preferred_included_kanji ?? '',
  );
  const [loading, setLoading] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [strokeCounts, setStrokeCounts] = useState<number[]>([]);
  const [soundCounts, setSoundCounts] = useState<number[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchNameFilterOptions()
      .then(({ strokeCounts: strokes, soundCounts: sounds }) => {
        setStrokeCounts(strokes);
        setSoundCounts(sounds);
      })
      .finally(() => setOptionsLoading(false));
  }, []);

  const strokeOptions = useMemo<SelectOption<number | typeof NO_FILTER_OPTION>[]>(
    () => [
      { label: '指定しない', value: NO_FILTER_OPTION },
      ...strokeCounts.map((count) => ({
        label: formatStrokeCount(count),
        value: count,
      })),
    ],
    [strokeCounts],
  );

  const soundOptions = useMemo<SelectOption<number | typeof NO_FILTER_OPTION>[]>(
    () => [
      { label: '指定しない', value: NO_FILTER_OPTION },
      ...soundCounts.map((count) => ({
        label: formatSoundCount(count),
        value: count,
      })),
    ],
    [soundCounts],
  );

  const kanjiCountOptions = useMemo<SelectOption<PreferredKanjiCount | typeof NO_FILTER_OPTION>[]>(
    () => [
      { label: '指定しない', value: NO_FILTER_OPTION },
      { label: PREFERRED_KANJI_COUNT_LABELS[1], value: 1 },
      { label: PREFERRED_KANJI_COUNT_LABELS[2], value: 2 },
      { label: PREFERRED_KANJI_COUNT_LABELS[3], value: 3 },
    ],
    [],
  );

  const handleSubmit = async () => {
    if (!gender) {
      setError('性別を選んでください');
      return;
    }

    const normalizedKanji = normalizeIncludedKanji(includedKanji);
    if (includedKanji.trim() && !normalizedKanji) {
      setError('含める漢字には漢字を入力してください');
      return;
    }

    setError('');
    setLoading(true);
    try {
      await onSubmit({
        preferred_gender: gender,
        preferred_stroke_count: strokeCount,
        preferred_sound_count: soundCount,
        preferred_kanji_count: kanjiCount,
        preferred_included_kanji: normalizedKanji || null,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.label}>性別</Text>
        <View style={styles.genderRow}>
          {PREFERRED_GENDER_OPTIONS.map(({ value, emoji, accent }) => {
            const selected = gender === value;
            return (
              <Pressable
                key={value}
                onPress={() => setGender(value)}
                style={({ pressed }) => [
                  styles.genderCard,
                  selected && { borderColor: accent, backgroundColor: accent + '14' },
                  pressed && styles.genderCardPressed,
                ]}
              >
                <Text style={[styles.genderEmoji, selected && { color: accent }]}>
                  {emoji}
                </Text>
                <Text style={[styles.genderLabel, selected && { color: accent }]}>
                  {PREFERRED_GENDER_LABELS[value]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {optionsLoading ? (
        <ActivityIndicator color={colors.primary} style={styles.optionsLoader} />
      ) : (
        <View style={styles.selectGroup}>
          <Select
            label="文字数"
            placeholder="指定しない"
            options={kanjiCountOptions}
            value={kanjiCount ?? NO_FILTER_OPTION}
            onChange={(value) => setKanjiCount(value === NO_FILTER_OPTION ? null : value)}
          />
          <Select
            label="画数"
            placeholder="指定しない"
            options={strokeOptions}
            value={strokeCount ?? NO_FILTER_OPTION}
            onChange={(value) => setStrokeCount(value === NO_FILTER_OPTION ? null : value)}
          />
          <Select
            label="音数"
            placeholder="指定しない"
            options={soundOptions}
            value={soundCount ?? NO_FILTER_OPTION}
            onChange={(value) => setSoundCount(value === NO_FILTER_OPTION ? null : value)}
          />
          <View style={styles.kanjiField}>
            <Input
              label="含める漢字"
              placeholder="例: 陽海（空欄で指定なし）"
              value={includedKanji}
              onChangeText={setIncludedKanji}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={styles.kanjiHint}>
              入力した漢字のいずれかを含む名前に絞ります
            </Text>
          </View>
        </View>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button
        title={submitLabel}
        onPress={handleSubmit}
        loading={loading}
        disabled={!gender}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  section: {
    gap: spacing.sm,
  },
  label: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '600',
    marginLeft: spacing.xs,
  },
  genderRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  genderCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.xs,
  },
  genderCardPressed: {
    opacity: 0.9,
  },
  genderEmoji: {
    fontSize: 32,
    color: colors.textMuted,
  },
  genderLabel: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
  },
  selectGroup: {
    gap: spacing.md,
  },
  kanjiField: {
    gap: spacing.xs,
  },
  kanjiHint: {
    ...typography.caption,
    color: colors.textMuted,
    marginLeft: spacing.xs,
  },
  optionsLoader: {
    marginVertical: spacing.md,
  },
  error: {
    ...typography.caption,
    color: colors.dislike,
    textAlign: 'center',
  },
});
