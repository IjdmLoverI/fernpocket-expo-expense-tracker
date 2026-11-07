import { zodResolver } from '@hookform/resolvers/zod';
import { Stack } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { AppText } from '@/components/AppText';
import { Button, type IconName } from '@/components/Button';
import { Chip, FieldLabel, TextField } from '@/components/Inputs';
import { Screen } from '@/components/Screen';
import { CURRENCY_CODES, parseAmount, toDecimalString } from '@/domain/money';
import type { WalletWithBalance } from '@/domain/types';
import type { WalletInput } from '@/db/repositories/wallets';
import { radius, spacing, touchTarget, WALLET_COLORS, WALLET_ICONS } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from '@/components/Icon';

const schema = z
  .object({
    name: z.string().trim().min(1).max(40),
    currency: z.enum(CURRENCY_CODES),
    icon: z.string(),
    color: z.string(),
    openingBalance: z.string(),
  })
  .refine((values) => values.openingBalance.trim() === '' || parseAmount(values.openingBalance, values.currency) !== null, {
    path: ['openingBalance'],
    message: 'balance',
  });

type Values = z.infer<typeof schema>;

interface WalletFormProps {
  title: string;
  initial?: WalletWithBalance | null;
  currencyLocked?: boolean;
  saving?: boolean;
  error?: string | null;
  onSubmit: (input: WalletInput) => void;
  onArchive?: () => void;
}

export function WalletForm({ title, initial, currencyLocked, saving, error, onSubmit, onArchive }: WalletFormProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { control, handleSubmit, setValue } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initial?.name ?? '',
      currency: initial?.currency ?? 'UAH',
      icon: initial?.icon ?? WALLET_ICONS[0],
      color: initial?.color ?? WALLET_COLORS[0],
      openingBalance: initial ? toDecimalString(initial.openingBalanceMinor, initial.currency) : '',
    },
  });
  const currency = useWatch({ control, name: 'currency' });
  const icon = useWatch({ control, name: 'icon' });
  const color = useWatch({ control, name: 'color' });

  const submit = handleSubmit((values) =>
    onSubmit({
      name: values.name,
      currency: values.currency,
      icon: values.icon,
      color: values.color,
      openingBalanceMinor: values.openingBalance.trim() ? (parseAmount(values.openingBalance, values.currency) ?? 0) : 0,
    }),
  );

  return (
    <Screen
      inset={false}
      footer={
        <View style={styles.footer}>
          {onArchive ? <Button label={initial?.archived ? t('wallets.unarchive') : t('wallets.archive')} variant="secondary" icon="archive-outline" onPress={onArchive} /> : null}
          <Button label={t('common.save')} icon="check" onPress={() => void submit()} loading={saving} style={styles.save} testID="save-wallet" />
        </View>
      }
    >
      <Stack.Screen options={{ title }} />
      <View style={styles.section}>
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField label={t('wallets.name')} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={fieldState.error ? t('wallets.nameError') : undefined} maxLength={40} testID="wallet-name" />
          )}
        />
      </View>
      <View style={styles.section}>
        <FieldLabel>{t('wallets.currency')}</FieldLabel>
        <View style={styles.wrap}>
          {CURRENCY_CODES.map((code) => (
            <Chip key={code} label={code} selected={currency === code} onPress={() => !currencyLocked && setValue('currency', code)} />
          ))}
        </View>
        {currencyLocked ? (
          <AppText variant="caption" tone="muted" style={styles.hint}>
            {t('wallets.currencyLocked')}
          </AppText>
        ) : null}
      </View>
      <View style={styles.section}>
        <Controller
          control={control}
          name="openingBalance"
          render={({ field, fieldState }) => (
            <TextField
              label={`${t('wallets.openingBalance')}, ${currency}`}
              value={field.value}
              onChangeText={field.onChange}
              keyboardType="numbers-and-punctuation"
              inputMode="decimal"
              placeholder="0"
              error={fieldState.error ? t('wallets.balanceError') : undefined}
            />
          )}
        />
      </View>
      <View style={styles.section}>
        <FieldLabel>{t('wallets.icon')}</FieldLabel>
        <View style={styles.wrap}>
          {WALLET_ICONS.map((name) => (
            <Pressable
              key={name}
              accessibilityRole="radio"
              accessibilityLabel={name.replace(/-/g, ' ')}
              aria-checked={icon === name}
              onPress={() => setValue('icon', name)}
              style={[styles.swatch, { borderColor: icon === name ? color : colors.border, backgroundColor: colors.surface }]}
            >
              <Icon name={name as IconName} size={24} color={icon === name ? color : colors.textMuted} />
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.section}>
        <FieldLabel>{t('wallets.color')}</FieldLabel>
        <ColorPicker value={color} colors={WALLET_COLORS} onChange={(value) => setValue('color', value)} />
      </View>
      {error ? (
        <AppText tone="danger" role="alert" style={styles.section}>
          {error}
        </AppText>
      ) : null}
    </Screen>
  );
}

export function ColorPicker({ value, colors: options, onChange }: { value: string; colors: readonly string[]; onChange: (value: string) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      {options.map((option) => (
        <Pressable
          key={option}
          accessibilityRole="radio"
          accessibilityLabel={option}
          aria-checked={value === option}
          onPress={() => onChange(option)}
          style={[styles.swatch, { borderColor: value === option ? colors.text : 'transparent' }]}
        >
          <View style={[styles.dot, { backgroundColor: option }]} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.xl },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hint: { marginTop: spacing.xs },
  swatch: {
    width: touchTarget.comfortable,
    height: touchTarget.comfortable,
    borderRadius: radius.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 28, height: 28, borderRadius: 14 },
  footer: { flexDirection: 'row', gap: spacing.md },
  save: { flex: 1 },
});
