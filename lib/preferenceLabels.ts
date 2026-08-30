import { formatKanjiCountBucket, formatSoundCount, formatStrokeCount } from './nameMetrics';
import { normalizeIncludedKanji } from './nameFilters';
import { GENDER_LABELS } from './names';
import { PreferredGender, PreferredKanjiCount, Profile } from './types';
import { colors } from './theme';

export const PREFERRED_GENDER_LABELS: Record<PreferredGender, string> = {
  boy: GENDER_LABELS.boy,
  girl: GENDER_LABELS.girl,
  any: '指定しない',
};

export const PREFERRED_GENDER_OPTIONS: {
  value: PreferredGender;
  emoji: string;
  accent: string;
}[] = [
  { value: 'girl', emoji: '♀', accent: '#C47B9A' },
  { value: 'boy', emoji: '♂', accent: '#7BA4C4' },
  { value: 'any', emoji: '◎', accent: colors.primary },
];

export const PREFERRED_KANJI_COUNT_LABELS: Record<PreferredKanjiCount, string> = {
  1: '1文字',
  2: '2文字',
  3: '3文字以上',
};

export function formatNamePreferencesSummary(
  prefs: Pick<
    Profile,
    | 'preferred_gender'
    | 'preferred_stroke_count'
    | 'preferred_sound_count'
    | 'preferred_kanji_count'
    | 'preferred_included_kanji'
  >,
): string {
  if (!prefs.preferred_gender) return '未設定';

  const parts = [PREFERRED_GENDER_LABELS[prefs.preferred_gender]];

  if (prefs.preferred_stroke_count != null) {
    parts.push(formatStrokeCount(prefs.preferred_stroke_count));
  }
  if (prefs.preferred_sound_count != null) {
    parts.push(formatSoundCount(prefs.preferred_sound_count));
  }
  if (prefs.preferred_kanji_count != null) {
    parts.push(
      prefs.preferred_kanji_count === 3
        ? formatKanjiCountBucket(3)
        : PREFERRED_KANJI_COUNT_LABELS[prefs.preferred_kanji_count],
    );
  }
  const included = normalizeIncludedKanji(prefs.preferred_included_kanji);
  if (included) {
    parts.push(`「${[...included].join('・')}」を含む`);
  }

  return parts.join(' · ');
}
