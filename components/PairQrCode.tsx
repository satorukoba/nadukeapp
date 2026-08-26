import React from 'react';
import { StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { buildPairQrValue } from '../lib/pairCode';
import { colors, radius, spacing } from '../lib/theme';

interface PairQrCodeProps {
  code: string;
  size?: number;
}

export function PairQrCode({ code, size = 180 }: PairQrCodeProps) {
  return (
    <View style={styles.wrap}>
      <QRCode
        value={buildPairQrValue(code)}
        size={size}
        color={colors.text}
        backgroundColor={colors.surface}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
});
