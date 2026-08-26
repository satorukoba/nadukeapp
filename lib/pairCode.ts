const PAIR_CODE_PATTERN = /^[A-Z0-9]{6}$/;

/** QR・ディープリンク用 */
export function buildPairQrValue(code: string): string {
  return `naduke://pair/${code.toUpperCase()}`;
}

/** QR・入力・URL からペアID（招待コード）を取り出す */
export function parsePairCode(raw: string): string | null {
  const trimmed = raw.trim();

  const deepLink = trimmed.match(/naduke:\/\/pair\/([A-Za-z0-9]{6})/i);
  if (deepLink) return deepLink[1].toUpperCase();

  const pathLink = trimmed.match(/\/pair\/([A-Za-z0-9]{6})/i);
  if (pathLink) return pathLink[1].toUpperCase();

  const upper = trimmed.toUpperCase();
  if (PAIR_CODE_PATTERN.test(upper)) return upper;

  return null;
}

export function isValidPairCode(code: string): boolean {
  return PAIR_CODE_PATTERN.test(code.trim().toUpperCase());
}
