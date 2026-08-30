import React, { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Button } from './ui/Button';
import { parsePairCode } from '../lib/pairCode';
import { colors, radius, spacing, typography } from '../lib/theme';

interface PairQrScannerProps {
  visible: boolean;
  onClose: () => void;
  onScan: (code: string) => void;
}

export function PairQrScanner({ visible, onClose, onScan }: PairQrScannerProps) {
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    if (!visible) {
      setScanned(false);
      return;
    }

    void getPermission();
  }, [visible, getPermission]);

  useEffect(() => {
    if (!visible) return;

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void getPermission();
      }
    });

    return () => sub.remove();
  }, [visible, getPermission]);

  const handleScan = useCallback(
    ({ data }: { data: string }) => {
      if (scanned) return;

      const code = parsePairCode(data);
      if (!code) return;

      setScanned(true);
      onScan(code);
      onClose();
    },
    [onClose, onScan, scanned],
  );

  const handleClose = () => {
    setScanned(false);
    onClose();
  };

  const handleAllow = async () => {
    // 一度拒否すると OS はダイアログを再表示しない。設定アプリへ誘導する。
    if (permission && !permission.granted && permission.canAskAgain === false) {
      await Linking.openSettings();
      return;
    }

    setRequesting(true);
    try {
      const result = await requestPermission();
      if (!result.granted && result.canAskAgain === false) {
        await Linking.openSettings();
      }
    } finally {
      setRequesting(false);
    }
  };

  if (Platform.OS === 'web') {
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.title}>QRコードの読み取り</Text>
            <Text style={styles.text}>
              QRコードの読み取りは、スマートフォンアプリでご利用いただけます。{'\n'}
              ペアIDを直接入力してください。
            </Text>
            <Button title="閉じる" onPress={handleClose} variant="secondary" />
          </View>
        </View>
      </Modal>
    );
  }

  const needsSettings = Boolean(
    permission && !permission.granted && permission.canAskAgain === false,
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <View style={styles.container}>
        {!permission?.granted ? (
          <View style={styles.center}>
            <Text style={styles.title}>カメラへのアクセスが必要です</Text>
            <Text style={styles.text}>
              {needsSettings
                ? 'カメラがオフになっています。設定アプリからカメラの使用を許可してください。'
                : 'QRコードを読み取るために、カメラを使用します。'}
            </Text>
            <Button
              title={needsSettings ? '設定を開く' : '許可する'}
              onPress={handleAllow}
              loading={requesting}
              style={styles.action}
            />
            <Button title="キャンセル" onPress={handleClose} variant="ghost" />
          </View>
        ) : (
          <>
            <CameraView
              style={styles.camera}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={scanned ? undefined : handleScan}
            />
            <View style={styles.overlay}>
              <Text style={styles.overlayText}>ペアのQRコードを枠内に合わせてください</Text>
              <View style={styles.frame} />
              <Pressable onPress={handleClose} style={styles.closeButton}>
                <Text style={styles.closeText}>閉じる</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  overlayText: {
    ...typography.body,
    color: '#fff',
    textAlign: 'center',
    marginBottom: spacing.lg,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  frame: {
    width: 240,
    height: 240,
    borderWidth: 2,
    borderColor: '#fff',
    borderRadius: radius.md,
    backgroundColor: 'transparent',
  },
  closeButton: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  closeText: {
    ...typography.body,
    color: '#fff',
    fontWeight: '600',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
    gap: spacing.md,
  },
  title: {
    ...typography.subtitle,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
  },
  text: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  action: {
    minWidth: 160,
  },
});
