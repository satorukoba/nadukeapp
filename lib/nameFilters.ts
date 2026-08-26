import { BabyName, NameFilter, NamePreferences, PreferredGender, Profile } from './types';

export function preferredGenderToGenders(
  preferred: Exclude<PreferredGender, 'any'>,
): ('boy' | 'girl' | 'unisex')[] {
  return preferred === 'boy' ? ['boy', 'unisex'] : ['girl', 'unisex'];
}

export function profileToNameFilter(
  profile: Pick<Profile, 'preferred_gender' | 'preferred_stroke_count' | 'preferred_sound_count'>,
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

  return filter;
}

export function profileToNamePreferences(profile: Profile): NamePreferences | null {
  if (!profile.preferred_gender) return null;
  return {
    preferred_gender: profile.preferred_gender,
    preferred_stroke_count: profile.preferred_stroke_count,
    preferred_sound_count: profile.preferred_sound_count,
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
    return true;
  });
}

type FilterableQuery<T> = {
  eq: (col: string, val: string | number) => T;
  in: (col: string, vals: string[]) => T;
};

/** Supabase のクエリに絞り込み条件を適用 */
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

  return q;
}
