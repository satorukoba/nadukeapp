import { supabase } from './supabase';

export async function fetchNameFilterOptions(): Promise<{
  strokeCounts: number[];
  soundCounts: number[];
  kanjiCounts: number[];
}> {
  const [strokeResult, soundResult, kanjiResult] = await Promise.all([
    supabase.from('names').select('stroke_count'),
    supabase.from('names').select('sound_count'),
    supabase.from('names').select('kanji_count'),
  ]);

  const strokeCounts = uniqueSorted(
    (strokeResult.data ?? []).map((row) => row.stroke_count).filter(isNumber),
  );
  const soundCounts = uniqueSorted(
    (soundResult.data ?? []).map((row) => row.sound_count).filter(isNumber),
  );
  const kanjiCounts = uniqueSorted(
    (kanjiResult.data ?? []).map((row) => row.kanji_count).filter(isNumber),
  );

  return { strokeCounts, soundCounts, kanjiCounts };
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function uniqueSorted(values: number[]): number[] {
  return [...new Set(values)].sort((a, b) => a - b);
}
