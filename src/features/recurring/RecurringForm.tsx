import { zodResolver } from '@hookform/resolvers/zod';
import { Stack } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { AppText } from '@/components/AppText';
import { Button, IconButton, type IconName } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { Chip, FieldLabel, SegmentedControl, SwitchRow, TextField } from '@/components/Inputs';
import { Screen } from '@/components/Screen';
import { isLocalDate, type LocalDate } from '@/domain/date';
import { parseAmount, toDecimalString } from '@/domain/money';
import { FREQUENCIES } from '@/domain/recurrence';
import type { Category, RecurringRuleInput, RecurringRuleRecord, WalletWithBalance } from '@/domain/types';
import { spacing } from '@/theme/tokens';

const schema = z.object({
  kind: z.enum(['expense', 'income']),
  amount: z.string(),
  walletId: z.string().min(1),
  categoryId: z.string(),
  note: z.string().max(200),
  frequency: z.enum(FREQUENCIES),
  interval: z.number().int().min(1).max(99),
  startDate: z.string().refine(isLocalDate),
  hasEnd: z.boolean(),
  endDate: z.string().refine(isLocalDate),
  paused: z.boolean(),
});

type Values = z.infer<typeof schema>;

interface RecurringFormProps {
  title: string;
  wallets: WalletWithBalance[];
  categories: Category[];
  today: LocalDate;
  initial?: RecurringRuleRecord | null;
  saving?: boolean;
  onSubmit: (input: RecurringRuleInput) => void;
  onDelete?: () => void;
}

export function RecurringForm({ title, wallets, categories, today, initial, saving, onSubmit, onDelete }: RecurringFormProps) {
  const { t } = useTranslation();
  const currencyOf = (walletId: string) => wallets.find((wallet) => wallet.id === walletId)?.currency ?? 'UAH';

  const { control, handleSubmit, setValue, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      kind: initial?.kind ?? 'expense',
      amount: initial ? toDecimalString(initial.amountMinor, currencyOf(initial.walletId)) : '',
      walletId: initial?.walletId ?? wallets[0]?.id ?? '',
      categoryId: initial?.categoryId ?? '',
      note: initial?.note ?? '',
      frequency: initial?.frequency ?? 'monthly',
      interval: initial?.interval ?? 1,
      startDate: initial?.startDate ?? today,
      hasEnd: Boolean(initial?.endDate),
      endDate: initial?.endDate ?? today,
      paused: initial?.paused ?? false,
    },
  });
  const kind = useWatch({ control, name: 'kind' });
  const walletId = useWatch({ control, name: 'walletId' });
  const categoryId = useWatch({ control, name: 'categoryId' });
  const frequency = useWatch({ control, name: 'frequency' });
  const interval = useWatch({ control, name: 'interval' });
  const hasEnd = useWatch({ control, name: 'hasEnd' });

  const submit = handleSubmit((values) => {
    const amountMinor = parseAmount(values.amount, currencyOf(values.walletId)) ?? 0;
    if (amountMinor <= 0) {
      setError('amount', { message: 'amount' });
      return;
    }
    onSubmit({
      walletId: values.walletId,
      categoryId: values.categoryId || null,
      kind: values.kind,
      amountMinor,
      note: values.note,
      frequency: values.frequency,
      interval: values.interval,
      startDate: values.startDate,
      endDate: values.hasEnd ? values.endDate : null,
      paused: values.paused,
    });
  });

  return (
    <Screen
      inset={false}
      footer={
        <View style={styles.footer}>
          {onDelete ? <Button label={t('common.delete')} variant="danger" icon="trash-can-outline" onPress={onDelete} /> : null}
          <Button label={t('common.save')} icon="check" onPress={() => void submit()} loading={saving} style={styles.save} />
        </View>
      }
    >
      <Stack.Screen options={{ title }} />
      <View style={styles.section}>
        <Controller
          control={control}
          name="kind"
          render={({ field }) => (
            <SegmentedControl
              label={t('transaction.kind')}
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: 'expense', label: t('common.expense') },
                { value: 'income', label: t('common.income') },
              ]}
            />
          )}
        />
      </View>
      <View style={styles.section}>
        <Controller
          control={control}
          name="amount"
          render={({ field }) => (
            <TextField
              label={t('transaction.amountLabel', { currency: currencyOf(walletId) })}
              value={field.value}
              onChangeText={field.onChange}
              keyboardType="decimal-pad"
              inputMode="decimal"
              error={formState.errors.amount ? t('transaction.errors.amount') : undefined}
            />
          )}
        />
      </View>
      <View style={styles.section}>
        <Controller
          control={control}
          name="note"
          render={({ field }) => <TextField label={t('transaction.note')} value={field.value} onChangeText={field.onChange} maxLength={200} />}
        />
      </View>
      <View style={styles.section}>
        <FieldLabel>{t('transaction.wallet')}</FieldLabel>
        <View style={styles.wrap}>
          {wallets.map((wallet) => (
            <Chip key={wallet.id} label={`${wallet.name} · ${wallet.currency}`} selected={wallet.id === walletId} onPress={() => setValue('walletId', wallet.id)} />
          ))}
        </View>
      </View>
      <View style={styles.section}>
        <FieldLabel>{t('transaction.category')}</FieldLabel>
        <View style={styles.wrap}>
          {categories
            .filter((category) => category.kind === kind)
            .map((category) => (
              <Chip
                key={category.id}
                label={category.name}
                icon={category.icon as IconName}
                color={category.color}
                selected={category.id === categoryId}
                onPress={() => setValue('categoryId', category.id)}
              />
            ))}
        </View>
      </View>
      <View style={styles.section}>
        <FieldLabel>{t('recurring.frequency')}</FieldLabel>
        <View style={styles.wrap}>
          {FREQUENCIES.map((value) => (
            <Chip key={value} label={t(`recurring.${value}`)} selected={frequency === value} onPress={() => setValue('frequency', value)} />
          ))}
        </View>
        <View style={styles.stepper}>
          <AppText>{t('recurring.everyN', { count: interval })}</AppText>
          <IconButton icon="minus" label={t('recurring.decrease')} filled onPress={() => setValue('interval', Math.max(1, interval - 1))} />
          <IconButton icon="plus" label={t('recurring.increase')} filled onPress={() => setValue('interval', Math.min(99, interval + 1))} />
        </View>
      </View>
      <View style={styles.section}>
        <Controller
          control={control}
          name="startDate"
          render={({ field }) => <DateField label={t('recurring.startDate')} value={field.value} today={today} onChange={field.onChange} />}
        />
      </View>
      <View style={styles.section}>
        <Controller control={control} name="hasEnd" render={({ field }) => <SwitchRow label={t('recurring.endDate')} value={field.value} onValueChange={field.onChange} hint={field.value ? undefined : t('recurring.noEnd')} />} />
        {hasEnd ? (
          <Controller control={control} name="endDate" render={({ field }) => <DateField label={t('recurring.endDate')} value={field.value} today={today} onChange={field.onChange} />} />
        ) : null}
      </View>
      <View style={styles.section}>
        <Controller control={control} name="paused" render={({ field }) => <SwitchRow label={t('recurring.pause')} value={field.value} onValueChange={field.onChange} />} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.xl },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.md },
  footer: { flexDirection: 'row', gap: spacing.md },
  save: { flex: 1 },
});
