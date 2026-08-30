import { Linking, Platform, Share } from 'react-native';

export function buildPairInviteMessage(code: string): string {
  return [
    '名付けで一緒に名前を選びませんか？',
    '',
    `ペアID: ${code}`,
    '',
    'アプリを開いて「ペア」タブから、このIDを入力するかQRコードを読み取ってください。',
  ].join('\n');
}

/** LINE に定型文付きで開く（未インストール時は LINE の案内ページへ） */
export async function sharePairCodeToLine(code: string): Promise<void> {
  const text = buildPairInviteMessage(code);
  const url = `https://line.me/R/msg/text/?${encodeURIComponent(text)}`;
  await Linking.openURL(url);
}

/** OSの共有シート（LINE / メッセージ / メールなど） */
export async function sharePairCode(code: string): Promise<boolean> {
  const message = buildPairInviteMessage(code);
  const result = await Share.share(
    Platform.OS === 'ios'
      ? { message }
      : { message, title: 'ペアIDを共有' },
  );

  if (Platform.OS === 'ios') {
    return result.action === Share.sharedAction;
  }
  return true;
}
