import { RankingFilter } from './types';

type RankingQuery<T> = {
  eq: (col: string, val: string | number | boolean) => T;
  lte: (col: string, val: string | number) => T;
};

/** name_rankings テーブルへの絞り込み（人気名前フィルタ用） */
export function applyRankingFilterToQuery<T extends RankingQuery<T>>(
  query: T,
  filter: RankingFilter,
): T {
  let q = query.eq('gender', filter.gender);

  if (filter.source != null) {
    q = q.eq('source', filter.source);
  }
  if (filter.year != null) {
    q = q.eq('year', filter.year);
  }
  if (filter.max_rank != null) {
    q = q.lte('rank', filter.max_rank);
  }

  return q;
}

/** デフォルトの人気ランキング条件 */
export const DEFAULT_RANKING_FILTER: Pick<RankingFilter, 'source' | 'max_rank'> = {
  source: 'manual',
  max_rank: 100,
};
