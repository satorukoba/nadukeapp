import { Platform } from 'react-native';
import { colors } from './theme';

const TIMING = {
  animation: 'timing' as const,
  config: {
    duration: 280,
  },
};

export const rootStackOptions = {
  headerShown: false,
  contentStyle: { backgroundColor: colors.background },
  animation: 'fade' as const,
  animationDuration: 280,
};

export const mainStackOptions = {
  headerShown: false,
  contentStyle: { backgroundColor: colors.background },
  animation: 'slide_from_right' as const,
  gestureEnabled: true,
  fullScreenGestureEnabled: Platform.OS === 'ios',
  animationDuration: 300,
};

export const tabStackOptions = {
  ...mainStackOptions,
  animation: 'none' as const,
};

export const pushStackOptions = {
  ...mainStackOptions,
  animation: 'slide_from_right' as const,
  transitionSpec: {
    open: TIMING,
    close: TIMING,
  },
};

export const fadeUpStackOptions = {
  ...rootStackOptions,
  animation: 'fade_from_bottom' as const,
  animationDuration: 320,
};

export const tabScreenOptions = {
  animation: (Platform.OS === 'ios' ? 'shift' : 'fade') as 'shift' | 'fade',
  transitionSpec: {
    animation: 'timing' as const,
    config: { duration: 220 },
  },
};
