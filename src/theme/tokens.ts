export interface Palette {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  accent: string;
  income: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  success: string;
  successSoft: string;
  track: string;
  overlay: string;
  tabBar: string;
}

/** Colours were checked for WCAG AA: body text and muted text pass 4.5:1 on background and surface. */
export const light: Palette = {
  background: '#F5F6F1',
  surface: '#FFFFFF',
  surfaceAlt: '#ECEFE7',
  border: '#D9DFD5',
  text: '#16201A',
  textMuted: '#55635A',
  primary: '#2B7448',
  onPrimary: '#FFFFFF',
  primarySoft: '#DCEFE2',
  accent: '#B86E12',
  income: '#22783A',
  danger: '#C2362F',
  dangerSoft: '#FBE3E1',
  warning: '#8F4F00',
  warningSoft: '#FCEBD2',
  success: '#22783A',
  successSoft: '#DCEFE2',
  track: '#E2E7DE',
  overlay: 'rgba(14, 20, 16, 0.45)',
  tabBar: '#FFFFFF',
};

export const dark: Palette = {
  background: '#0E1310',
  surface: '#171E1A',
  surfaceAlt: '#212A24',
  border: '#2D3831',
  text: '#E9F0EB',
  textMuted: '#A3B1A7',
  primary: '#63C48E',
  onPrimary: '#06130B',
  primarySoft: '#1F3A2A',
  accent: '#F0B45A',
  income: '#6FD49A',
  danger: '#FF8A80',
  dangerSoft: '#3D1F1D',
  warning: '#F5B95F',
  warningSoft: '#3A2C14',
  success: '#6FD49A',
  successSoft: '#1F3A2A',
  track: '#2A342D',
  overlay: 'rgba(0, 0, 0, 0.6)',
  tabBar: '#141A16',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 18, xl: 24, pill: 999 } as const;

/** 44 pt is Apple's minimum touch target; Android asks for 48 dp, so interactive rows use 48. */
export const touchTarget = { min: 44, comfortable: 48 } as const;

export const typography = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: '700' },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  callout: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  overline: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
} as const;

export type TypographyVariant = keyof typeof typography;

export const WALLET_COLORS = ['#2B8A3E', '#1971C2', '#E67700', '#7048E8', '#C2255C', '#0C8599', '#5C940D', '#495057'] as const;
export const CATEGORY_COLORS = [
  '#2F9E44', '#E8590C', '#1971C2', '#7048E8', '#E67700', '#E03131',
  '#C2255C', '#0C8599', '#3B5BDB', '#868E96', '#5C940D', '#D6336C',
] as const;

export const WALLET_ICONS = ['credit-card-outline', 'wallet-outline', 'cash', 'piggy-bank-outline', 'bank-outline', 'safe-square-outline'] as const;
export const CATEGORY_ICONS = [
  'cart-outline', 'silverware-fork-knife', 'coffee-outline', 'bus', 'car-outline', 'home-outline', 'flash-outline',
  'medical-bag', 'movie-open-outline', 'shopping-outline', 'airplane', 'school-outline', 'gift-outline', 'paw',
  'dumbbell', 'cellphone', 'briefcase-outline', 'laptop', 'cash-plus', 'dots-horizontal-circle-outline',
] as const;
