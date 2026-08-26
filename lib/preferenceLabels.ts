import { formatSoundCount, formatStrokeCount } from './nameMetrics';
import { GENDER_LABELS } from './names';
import { PreferredGender, Profile } from './types';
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

export function formatNamePreferencesSummary(
  prefs: Pick<Profile, 'preferred_gender' | 'preferred_stroke_count' | 'preferred_sound_count'>,
): string {
  if (!prefs.preferred_gender) return '未設定';

  const parts = [PREFERRED_GENDER_LABELS[prefs.preferred_gender]];

  if (prefs.preferred_stroke_count != null) {
    parts.push(formatStrokeCount(prefs.preferred_stroke_count));
  }
  if (prefs.preferred_sound_count != null) {
    parts.push(formatSoundCount(prefs.preferred_sound_count));
  }

  return parts.join(' · ');
}
