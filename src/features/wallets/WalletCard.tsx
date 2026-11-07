import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import type { IconName } from '@/components/Button';
import type { WalletWithBalance } from '@/domain/types';
import { useFormat } from '@/hooks/useFormat';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from '@/components/Icon';

export function WalletCard({ wallet, onPress }: { wallet: WalletWithBalance; onPress: () => void }) {
  const { colors } = useTheme();
  const format = useFormat();
  const balance = format.money(wallet.balanceMinor, wallet.currency);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${wallet.name}, ${balance}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.85 : 1 }]}
    >
      <View style={[styles.icon, { backgroundColor: `${wallet.color}22` }]}>
        <Icon name={wallet.icon as IconName} size={20} color={wallet.color} />
      </View>
      <AppText variant="caption" tone="muted" numberOfLines={1}>
        {wallet.name}
      </AppText>
      <AppText variant="headline" tabular numberOfLines={1} adjustsFontSizeToFit tone={wallet.balanceMinor < 0 ? 'danger' : 'default'}>
        {balance}
      </AppText>
    </Pressable>
  );
}

export function AddWalletCard({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles.add, { borderColor: colors.border, opacity: pressed ? 0.85 : 1 }]}
    >
      <Icon name="plus" size={22} color={colors.primary} />
      <AppText variant="caption" tone="primary" weight="600" align="center">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 152,
    minHeight: 108,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
    gap: spacing.xs,
    justifyContent: 'space-between',
  },
  add: { borderStyle: 'dashed', borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', width: 120 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
