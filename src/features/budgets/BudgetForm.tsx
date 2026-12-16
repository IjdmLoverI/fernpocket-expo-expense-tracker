import { zodResolver } from '@hookform/resolvers/zod';
import { Stack } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { AppText } from '@/components/AppText';
import { Button, type IconName } from '@/components/Button';
import { Chip, FieldLabel, TextField } from '@/components/Inputs';
import { Screen } from '@/components/Screen';
import { CURRENCY_CODES, parseAmount, toDecimalString, type CurrencyCode } from '@/domain/money';
import type { Budget, BudgetInput, Category } from '@/domain/types';
import { spacing } from '@/theme/tokens';

const THRESHOLDS = [50, 75, 80, 90, 100] as const;

const schema = z
  .object({
    categoryId: z.string(),
    currency: z.enum(CURRENCY_CODES),
    limit: z.string(),
    alertThreshold: z.number().int().min(1).max(100),
  })
  .refine((values) => (parseAmount(values.limit, values.currency) ?? 0) > 0, { path: ['limit'], message: 'limit' });

type Values = z.infer<typeof schema>;

interface BudgetFormProps {
  title: string;
  categories: Category[];
  currencies: CurrencyCode[];
  initial?: Budget | null;
  defaultCurrency: CurrencyCode;
  saving?: boolean;
  error?: string | null;
  onSubmit: (input: BudgetInput) => void;
  onDelete?: () => void;
}

export function BudgetForm({ title, categories, currencies, initial, defaultCurrency, saving, error, onSubmit, onDelete }: BudgetFormProps) {
  const { t } = useTranslation();
  const { control, handleSubmit, setValue } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      categoryId: initial?.categoryId ?? '',
      currency: initial?.currency ?? defaultCurrency,
      limit: initial ? toDecimalString(initial.limitMinor, initial.currency) : '',
      alertThreshold: initial?.alertThreshold ?? 80,
    },
  });
  const categoryId = useWatch({ control, name: 'categoryId' });
  const currency = useWatch({ control, name: 'currency' });
  const threshold = useWatch({ control, name: 'alertThreshold' });

  const submit = handleSubmit((values) =>
    onSubmit({
      categoryId: values.categoryId || null,
      currency: values.currency,
      limitMinor: parseAmount(values.limit, values.currency) ?? 0,
      alertThreshold: values.alertThreshold,
    }),
  );

  return (
    <Screen
      inset={false}
      footer={
        <View style={styles.footer}>
          {onDelete ? <Button label={t('common.delete')} variant="danger" icon="trash-can-outline" onPress={onDelete} /> : null}
          <Button label={t('common.save')} icon="check" onPress={() => void submit()} loading={saving} style={styles.save} testID="save-budget" />
        </View>
      }
    >
      <Stack.Screen options={{ title }} />

      <View style={styles.section}>
        <FieldLabel>{t('budgets.scope')}</FieldLabel>
        <View style={styles.wrap}>
          <Chip label={t('budgets.overall')} icon="chart-donut" selected={categoryId === ''} onPress={() => setValue('categoryId', '')} />
          {categories
            .filter((category) => category.kind === 'expense')
            .map((category) => (
              <Chip
                key={category.id}
                label={category.name}
                icon={category.icon as IconName}
                color={category.color}
                selected={categoryId === category.id}
                onPress={() => setValue('categoryId', category.id)}
              />
            ))}
        </View>
      </View>

      <View style={styles.section}>
        <FieldLabel>{t('budgets.currency')}</FieldLabel>
        <View style={styles.wrap}>
          {currencies.map((code) => (
            <Chip key={code} label={code} selected={currency === code} onPress={() => setValue('currency', code)} />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Controller
          control={control}
          name="limit"
          render={({ field, fieldState }) => (
            <TextField
              label={`${t('budgets.limit')}, ${currency}`}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              keyboardType="decimal-pad"
              inputMode="decimal"
              placeholder="5000"
              error={fieldState.error ? t('budgets.limitError') : undefined}
              testID="budget-limit"
            />
          )}
        />
      </View>

      <View style={styles.section}>
        <FieldLabel>{t('budgets.threshold')}</FieldLabel>
        <View style={styles.wrap}>
          {THRESHOLDS.map((value) => (
            <Chip key={value} label={t('budgets.thresholdValue', { value })} selected={threshold === value} onPress={() => setValue('alertThreshold', value)} />
          ))}
        </View>
      </View>

      {error ? (
        <AppText tone="danger" role="alert" style={styles.section}>
          {error}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.xl },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  footer: { flexDirection: 'row', gap: spacing.md },
  save: { flex: 1 },
});
