import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';

interface IllustrationProps {
  size?: number;
}

/** Wallet with coins: onboarding slide 1. */
export function WalletArt({ size = 200 }: IllustrationProps) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Circle cx={100} cy={100} r={92} fill={colors.primarySoft} />
      <Rect x={38} y={66} width={124} height={84} rx={16} fill={colors.primary} />
      <Rect x={38} y={56} width={110} height={26} rx={12} fill={colors.income} opacity={0.85} />
      <Rect x={120} y={92} width={48} height={32} rx={10} fill={colors.surface} />
      <Circle cx={136} cy={108} r={6} fill={colors.primary} />
      <G>
        <Circle cx={66} cy={46} r={16} fill={colors.accent} />
        <Circle cx={66} cy={46} r={10} fill="none" stroke={colors.surface} strokeWidth={3} />
        <Circle cx={96} cy={32} r={12} fill={colors.accent} opacity={0.8} />
      </G>
      <Path d="M52 166 h96" stroke={colors.border} strokeWidth={6} strokeLinecap="round" />
    </Svg>
  );
}

/** Receipt under a scanning frame: onboarding slide 2. */
export function ReceiptArt({ size = 200 }: IllustrationProps) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Circle cx={100} cy={100} r={92} fill={colors.warningSoft} />
      <Path
        d="M62 34 h76 v128 l-9.5 -8 l-9.5 8 l-9.5 -8 l-9.5 8 l-9.5 -8 l-9.5 8 l-9.5 -8 l-9.5 8 z"
        fill={colors.surface}
        stroke={colors.border}
        strokeWidth={2}
      />
      {[58, 74, 90, 106].map((y, index) => (
        <G key={y}>
          <Line x1={74} y1={y} x2={index % 2 ? 108 : 116} y2={y} stroke={colors.textMuted} strokeWidth={4} strokeLinecap="round" opacity={0.5} />
          <Line x1={118} y1={y} x2={128} y2={y} stroke={colors.textMuted} strokeWidth={4} strokeLinecap="round" opacity={0.5} />
        </G>
      ))}
      <Line x1={74} y1={128} x2={128} y2={128} stroke={colors.primary} strokeWidth={6} strokeLinecap="round" />
      <Path d="M44 52 v-16 h16 M140 36 h16 v16 M156 148 v16 h-16 M60 164 h-16 v-16" stroke={colors.accent} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Line x1={48} y1={96} x2={152} y2={96} stroke={colors.accent} strokeWidth={3} opacity={0.8} />
    </Svg>
  );
}

/** Budget gauge: onboarding slide 3. */
export function BudgetArt({ size = 200 }: IllustrationProps) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Circle cx={100} cy={100} r={92} fill={colors.successSoft} />
      <Path d="M40 128 a60 60 0 0 1 120 0" stroke={colors.track} strokeWidth={18} fill="none" strokeLinecap="round" />
      <Path d="M40 128 a60 60 0 0 1 96 -48" stroke={colors.success} strokeWidth={18} fill="none" strokeLinecap="round" />
      <Path d="M136 80 a60 60 0 0 1 18 26" stroke={colors.warning} strokeWidth={18} fill="none" strokeLinecap="round" />
      <Line x1={100} y1={128} x2={130} y2={92} stroke={colors.text} strokeWidth={6} strokeLinecap="round" />
      <Circle cx={100} cy={128} r={10} fill={colors.text} />
      <Rect x={60} y={150} width={80} height={14} rx={7} fill={colors.surface} />
    </Svg>
  );
}
