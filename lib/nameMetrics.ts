/** 拗音・促音の小書きかな（音数カウントでは1モーラに含めない） */
const SMALL_KANA = /[ぁぃぅぇぉゃゅょゎゕゖ]/;

/**
 * 名付けでいう「音の数」（ひらがな読みのモーラ数）。
 * 小書きの拗音は前の音に含め、それ以外のかな1文字を1音と数える。
 *
 * 例: ひなた→3, ゆうま→3, しおり→3, かのん→3
 */
export function countSoundUnits(reading: string): number {
  let count = 0;
  for (const char of reading.normalize('NFKC')) {
    if (!SMALL_KANA.test(char)) {
      count += 1;
    }
  }
  return count;
}

export function formatStrokeCount(count: number | null | undefined): string {
  return count != null ? `${count}画` : '—';
}

export function formatSoundCount(count: number | null | undefined): string {
  return count != null ? `${count}音` : '—';
}
