export type Gender = 'boy' | 'girl' | 'unisex';

/** ユーザーが探している性別 */
export type PreferredGender = 'boy' | 'girl' | 'any';

/** 文字数条件: 1 / 2 = ちょうど、3 = 3文字以上 */
export type PreferredKanjiCount = 1 | 2 | 3;

export interface Profile {
  id: string;
  display_name: string;
  couple_id: string | null;
  preferred_gender: PreferredGender | null;
  preferred_stroke_count: number | null;
  preferred_sound_count: number | null;
  preferred_kanji_count: PreferredKanjiCount | null;
  /** 含めたい漢字（連結文字列。例: "陽海"） */
  preferred_included_kanji: string | null;
  created_at: string;
}

export interface NamePreferences {
  preferred_gender: PreferredGender;
  preferred_stroke_count: number | null;
  preferred_sound_count: number | null;
  preferred_kanji_count: PreferredKanjiCount | null;
  preferred_included_kanji: string | null;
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
  /** 漢字表記の文字数 */
  kanji_count: number;
}

/** 人気ランキング用の性別（boy / girl のみ） */
export type RankingGender = 'boy' | 'girl';

export interface NameRanking {
  id: string;
  name_id: string;
  gender: RankingGender;
  rank: number;
  source: string;
  year: number;
  created_at: string;
}

/** ランキング付きの名前（JOIN 結果用） */
export interface RankedName extends BabyName {
  rank: number;
  ranking_gender: RankingGender;
  ranking_source: string;
  ranking_year: number;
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
  kanji_count?: number;
  kanji_count_min?: number;
  kanji_count_max?: number;
  /** 名前にいずれかの漢字が含まれる（クライアント側で適用） */
  included_kanji?: string;
  gender?: Gender;
  /** 複数性別（例: 男の子＋どちらでも） */
  genders?: Gender[];
}

/** 人気ランキングでの絞り込み */
export interface RankingFilter {
  gender: RankingGender;
  source?: string;
  year?: number | null;
  max_rank?: number;
}
