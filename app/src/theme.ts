// Design tokens (G1, V2). No React Native imports: tests/contrast.test.ts reads this with plain Node.

export const colors = {
  yellow: '#FFD60A',
  brand: '#1F4489',
  blue: '#0A3FD6',
  red: '#D70015',
  green: '#7EE787',
  white: '#FFFFFF',
  black: '#000000',
  background: '#111418',
  surface: '#1F252C',
  textMuted: '#D0D7DE',
} as const;

export const buttonVariants = {
  yellow: { background: colors.yellow, text: colors.black, border: null },
  blue: { background: colors.blue, text: colors.white, border: colors.white },
  white: { background: colors.white, text: colors.black, border: null },
  red: { background: colors.red, text: colors.white, border: colors.white },
  dark: { background: colors.surface, text: colors.white, border: colors.white },
} as const;

export type ButtonVariant = keyof typeof buttonVariants;

export const fonts = {
  regular: 'AtkinsonHyperlegibleNext_400Regular',
  semiBold: 'AtkinsonHyperlegibleNext_600SemiBold',
  extraBold: 'AtkinsonHyperlegibleNext_800ExtraBold',
} as const;

export const SCREEN_RADIUS = 62;
export const INSET = 12;
export const BUTTON_RADIUS = SCREEN_RADIUS - INSET;
export const MIN_TOUCH = 64;
