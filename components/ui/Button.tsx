import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextStyle,
  ViewStyle,
} from 'react-native';
import { colors, radius, typography } from '../../lib/theme';

interface ButtonProps {
  title?: string;
  icon?: React.ReactNode;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'like' | 'dislike';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}

export function Button({
  title,
  icon,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        variantStyles[variant],
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'secondary' || variant === 'ghost' ? colors.primary : '#fff'} />
      ) : icon ? (
        icon
      ) : (
        <Text style={[styles.text, textStyles[variant]]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  disabled: {
    opacity: 0.5,
  },
  text: {
    ...typography.subtitle,
    fontWeight: '500',
  },
});

const variantStyles: Record<string, ViewStyle> = {
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  ghost: { backgroundColor: 'transparent' },
  like: {
    backgroundColor: colors.like,
    width: 72,
    height: 72,
    borderRadius: 36,
    minHeight: 72,
    minWidth: 72,
    padding: 0,
    overflow: 'visible',
  },
  dislike: {
    backgroundColor: colors.dislike,
    width: 72,
    height: 72,
    borderRadius: 36,
    minHeight: 72,
    minWidth: 72,
    padding: 0,
    overflow: 'visible',
  },
};

const textStyles: Record<string, TextStyle> = {
  primary: { color: '#FFFFFF' },
  secondary: { color: colors.text },
  ghost: { color: colors.primary },
  like: { color: '#FFFFFF', fontSize: 24 },
  dislike: { color: '#FFFFFF', fontSize: 24 },
};
