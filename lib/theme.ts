export const colors = {
  background: '#FAF8F5',
  surface: '#FFFFFF',
  primary: '#8B7355',
  primaryLight: '#C4A882',
  text: '#2C2825',
  textSecondary: '#6B6560',
  textMuted: '#9C9590',
  like: '#5A8F6E',
  likeBg: '#E8F3EC',
  dislike: '#C97B7B',
  dislikeBg: '#FCEAEA',
  border: '#E8E4DF',
  shadow: 'rgba(44, 40, 37, 0.08)',
  overlay: 'rgba(44, 40, 37, 0.4)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  full: 999,
};

export const typography = {
  hero: { fontSize: 32, fontWeight: '300' as const, letterSpacing: 2 },
  title: { fontSize: 24, fontWeight: '500' as const },
  subtitle: { fontSize: 16, fontWeight: '400' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  caption: { fontSize: 13, fontWeight: '400' as const },
  name: { fontSize: 42, fontWeight: '300' as const, letterSpacing: 4 },
};
