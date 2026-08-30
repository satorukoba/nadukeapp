import { Platform, Share } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import type { View } from 'react-native';

function ensureFileUri(uri: string): string {
  if (uri.startsWith('file://') || uri.startsWith('content://') || uri.startsWith('data:')) {
    return uri;
  }
  return `file://${uri}`;
}

/** Capture a view as PNG and open the OS share sheet (LINE / Messages / etc.). */
export async function shareViewAsImage(
  viewRef: RefObject<View | null>,
  options?: { dialogTitle?: string },
): Promise<void> {
  if (!viewRef.current) {
    throw new Error('共有する画像を準備できませんでした');
  }

  const uri = await captureRef(viewRef, {
    format: 'png',
    quality: 1,
    result: 'tmpfile',
  });

  const fileUri = ensureFileUri(uri);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'image/png',
      dialogTitle: options?.dialogTitle ?? 'ワードクラウドを共有',
      UTI: 'public.png',
    });
    return;
  }

  // Fallback (mainly web / limited environments)
  await Share.share(
    Platform.OS === 'ios'
      ? { url: fileUri }
      : { message: fileUri, title: options?.dialogTitle ?? 'ワードクラウドを共有' },
  );
}
