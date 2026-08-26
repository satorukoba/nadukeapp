export type Gender = 'boy' | 'girl' | 'unisex';

/** ユーザーが探している性別 */
export type PreferredGender = 'boy' | 'girl' | 'any';

export interface Profile {
  id: string;
  display_name: string;
  couple_id: string | null;
  preferred_gender: PreferredGender | null;
  preferred_stroke_count: number | null;
  preferred_sound_count: number | null;
  created_at: string;
}

export interface NamePreferences {
  preferred_gender: PreferredGender;
  preferred_stroke_count: number | null;
  preferred_sound_count: number | null;
}

export interface Couple {
  id: string;
  invite_code: string;
  user1_id: string;
  user2_id: string | null;
  created_at: string;
}

export interface BabyName {
  id: string;
  name: string;
  reading: string;
  gender: Gender;
  /** 名前（漢字）の総画数。姓名判断などで使う */
  stroke_count: number;
  /** ひらがな読みの音数（モーラ数） */
  sound_count: number;
}

export interface Swipe {
  id: string;
  user_id: string;
  name_id: string;
  liked: boolean;
  created_at: string;
}

export interface Match extends BabyName {
  partner_liked_at?: string;
  my_liked_at?: string;
}

export interface LikedName extends BabyName {
  liked_at?: string;
  is_match?: boolean;
}

export interface Tendency {
  totalLiked: number;
  totalSwiped: number;
  byGender: Record<Gender, number>;
}

/** スワイプ対象の絞り込み条件（画数・音数など） */
export interface NameFilter {
  stroke_count?: number;
  sound_count?: number;
  gender?: Gender;
  /** 複数性別（例: 男の子＋どちらでも） */
  genders?: Gender[];
}
