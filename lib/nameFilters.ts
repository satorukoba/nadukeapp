import {
  BabyName,
  NameFilter,
  NamePreferences,
  PreferredGender,
  PreferredKanjiCount,
  Profile,
} from './types';

/** CJK 統合漢字・互換漢字のざっくり範囲 */
const KANJI_CHAR = /[\u3400-\u9FFF\uF900-\uFAFF]/;

export function preferredGenderToGenders(
  preferred: Exclude<PreferredGender, 'any'>,
): ('boy' | 'girl' | 'unisex')[] {
  return preferred === 'boy' ? ['boy', 'unisex'] : ['girl', 'unisex'];
}

/** 入力から漢字だけを取り出し、重複を除いて連結する */
export function normalizeIncludedKanji(input: string | null | undefined): string {
  if (!input) return '';
  const seen = new Set<string>();
  const chars: string[] = [];
  for (const char of input.normalize('NFKC')) {
    if (KANJI_CHAR.test(char) && !seen.has(char)) {
      seen.add(char);
      chars.push(char);
    }
  }
  return chars.join('');
}

/** 名前が指定漢字のいずれかを含むか（空なら常に true） */
export function nameIncludesAnyKanji(name: string, includedKanji: string): boolean {
  if (!includedKanji) return true;
  return [...includedKanji].some((char) => name.includes(char));
}

export function profileToNameFilter(
  profile: Pick<
    Profile,
    | 'preferred_gender'
    | 'preferred_stroke_count'
    | 'preferred_sound_count'
    | 'preferred_kanji_count'
    | 'preferred_included_kanji'
  >,
): NameFilter | null {
  if (!profile.preferred_gender) return null;

  const filter: NameFilter = {};

  if (profile.preferred_gender !== 'any') {
    filter.genders = preferredGenderToGenders(profile.preferred_gender);
  }

  if (profile.preferred_stroke_count != null) {
    filter.stroke_count = profile.preferred_stroke_count;
  }
  if (profile.preferred_sound_count != null) {
    filter.sound_count = profile.preferred_sound_count;
  }

  const kanjiCount = profile.preferred_kanji_count as PreferredKanjiCount | null;
  if (kanjiCount === 1 || kanjiCount === 2) {
    filter.kanji_count = kanjiCount;
  } else if (kanjiCount === 3) {
    filter.kanji_count_min = 3;
  }

  const included = normalizeIncludedKanji(profile.preferred_included_kanji);
  if (included) {
    filter.included_kanji = included;
  }

  return filter;
}

export function profileToNamePreferences(profile: Profile): NamePreferences | null {
  if (!profile.preferred_gender) return null;
  return {
    preferred_gender: profile.preferred_gender,
    preferred_stroke_count: profile.preferred_stroke_count ?? null,
    preferred_sound_count: profile.preferred_sound_count ?? null,
    preferred_kanji_count: profile.preferred_kanji_count ?? null,
    preferred_included_kanji: profile.preferred_included_kanji ?? null,
  };
}

export function filterNames(names: BabyName[], filter: NameFilter): BabyName[] {
  return names.filter((name) => {
    if (filter.genders?.length && !filter.genders.includes(name.gender)) {
      return false;
    }
    if (filter.gender != null && name.gender !== filter.gender) {
      return false;
    }
    if (filter.stroke_count != null && name.stroke_count !== filter.stroke_count) {
      return false;
    }
    if (filter.sound_count != null && name.sound_count !== filter.sound_count) {
      return false;
    }
    if (filter.kanji_count != null && name.kanji_count !== filter.kanji_count) {
      return false;
    }
    if (filter.kanji_count_min != null && name.kanji_count < filter.kanji_count_min) {
      return false;
    }
    if (filter.kanji_count_max != null && name.kanji_count > filter.kanji_count_max) {
      return false;
    }
    if (filter.included_kanji && !nameIncludesAnyKanji(name.name, filter.included_kanji)) {
      return false;
    }
    return true;
  });
}

type FilterableQuery<T> = {
  eq: (col: string, val: string | number) => T;
  in: (col: string, vals: string[]) => T;
  gte: (col: string, val: string | number) => T;
  lte: (col: string, val: string | number) => T;
};

/** Supabase のクエリに絞り込み条件を適用（included_kanji はクライアント側） */
export function applyNameFilterToQuery<T extends FilterableQuery<T>>(
  query: T,
  filter: NameFilter,
): T {
  let q = query;

  if (filter.genders?.length) {
    q = q.in('gender', filter.genders);
  } else if (filter.gender != null) {
    q = q.eq('gender', filter.gender);
  }

  if (filter.stroke_count != null) {
    q = q.eq('stroke_count', filter.stroke_count);
  }
  if (filter.sound_count != null) {
    q = q.eq('sound_count', filter.sound_count);
  }
  if (filter.kanji_count != null) {
    q = q.eq('kanji_count', filter.kanji_count);
  }
  if (filter.kanji_count_min != null) {
    q = q.gte('kanji_count', filter.kanji_count_min);
  }
  if (filter.kanji_count_max != null) {
    q = q.lte('kanji_count', filter.kanji_count_max);
  }

  return q;
}
