import { zodResolver } from '@hookform/resolvers/zod';
import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { AmountDisplay, AmountKeypad } from '@/components/AmountKeypad';
import { AppText } from '@/components/AppText';
import { Button, IconButton, type IconName } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { Chip, FieldLabel, SegmentedControl, TextField } from '@/components/Inputs';
import { Screen } from '@/components/Screen';
import { CategoryIcon } from '@/components/Surfaces';
import { isLocalDate, type LocalDate } from '@/domain/date';
import { keypadToMinor, minorToKeypad } from '@/domain/keypad';
import type { CurrencyCode } from '@/domain/money';
import type { Category, TransactionInput, TransactionKind, TransactionView, WalletWithBalance } from '@/domain/types';
import type { ReceiptDraft, ReceiptImage } from '@/features/receipts/types';
import { useFormat } from '@/hooks/useFormat';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const schema = z
  .object({
    kind: z.enum(['expense', 'income']),
    amount: z.string(),
    walletId: z.string().min(1, 'wallet'),
    categoryId: z.string().min(1, 'category'),
    occurredOn: z.string().refine(isLocalDate, 'date'),
    note: z.string().max(200, 'note'),
    merchant: z.string().max(120),
    photoUri: z.string().nullable(),
  })
  .refine((values) => Number(values.amount || '0') > 0, { path: ['amount'], message: 'amount' });

export type TransactionFormValues = z.infer<typeof schema>;

export interface ReceiptPrefill {
  image: ReceiptImage;
  draft: ReceiptDraft | null;
}

interface TransactionFormProps {
  title: string;
  wallets: WalletWithBalance[];
  categories: Category[];
  today: LocalDate;
  initial?: TransactionView | null;
  defaultKind?: TransactionKind;
  receipt?: ReceiptPrefill | null;
  saving?: boolean;
  onSubmit: (input: TransactionInput) => void;
  onDelete?: () => void;
  onPickPhoto?: () => Promise<string | null>;
  onScan?: () => void;
}

const HINT_TO_CATEGORY: Record<string, string> = {
  groceries: 'cat-groceries',
  dining: 'cat-dining',
  transport: 'cat-transport',
  health: 'cat-health',
  entertainment: 'cat-entertainment',
  utilities: 'cat-utilities',
};

function initialValues(props: TransactionFormProps): TransactionFormValues {
  const { initial, receipt, wallets, categories, today, defaultKind = 'expense' } = props;
  if (initial) {
    return {
      kind: initial.kind,
      amount: minorToKeypad(initial.amountMinor, initial.currency),
      walletId: initial.walletId,
      categoryId: initial.categoryId ?? '',
      occurredOn: initial.occurredOn,
      note: initial.note,
      merchant: initial.merchant ?? '',
      photoUri: initial.photoUri,
    };
  }

  const draft = receipt?.draft;
  const wallet = (draft?.currency && wallets.find((entry) => entry.currency === draft.currency)) || wallets[0];
  const hinted = draft?.categoryHint ? HINT_TO_CATEGORY[draft.categoryHint] : undefined;
  const category = categories.find((entry) => entry.id === hinted && entry.kind === 'expense');
  return {
    kind: draft ? 'expense' : defaultKind,
    amount: draft?.totalMinor ? minorToKeypad(draft.totalMinor, draft.currency ?? wallet?.currency ?? 'UAH') : '',
    walletId: wallet?.id ?? '',
    categoryId: category?.id ?? '',
    occurredOn: draft?.occurredOn ?? today,
    note: draft?.items.length ? draft.items.map((item) => item.name).join(', ').slice(0, 200) : '',
    merchant: draft?.merchant ?? '',
    photoUri: receipt?.image.uri ?? null,
  };
}

/** Add and edit form. Amounts are typed on the keypad and stored in the wallet currency's minor units. */
export function TransactionForm(props: TransactionFormProps) {
  const { title, wallets, categories, today, initial, receipt, saving, onSubmit, onDelete, onPickPhoto, onScan } = props;
  const { t } = useTranslation();
  const { colors } = useTheme();
  const format = useFormat();

  const { control, handleSubmit, setValue, formState } = useForm<TransactionFormValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(props),
    mode: 'onSubmit',
  });

  const kind = useWatch({ control, name: 'kind' });
  const walletId = useWatch({ control, name: 'walletId' });
  const categoryId = useWatch({ control, name: 'categoryId' });
  const photoUri = useWatch({ control, name: 'photoUri' });
  const merchant = useWatch({ control, name: 'merchant' });

  const wallet = wallets.find((entry) => entry.id === walletId);
  const currency: CurrencyCode = wallet?.currency ?? 'UAH';
  const visibleCategories = useMemo(() => categories.filter((category) => category.kind === kind), [categories, kind]);

  useEffect(() => {
    if (categoryId && !visibleCategories.some((category) => category.id === categoryId)) setValue('categoryId', '');
  }, [categoryId, setValue, visibleCategories]);

  const mismatch = receipt?.draft?.currency && wallet && receipt.draft.currency !== wallet.currency ? receipt.draft.currency : null;
  const errorText = (key: string | undefined) => (key ? t(`transaction.errors.${key as 'amount'}`) : undefined);

  const submit = handleSubmit((values) =>
    onSubmit({
      kind: values.kind,
      amountMinor: keypadToMinor(values.amount, currency),
      walletId: values.walletId,
      categoryId: values.categoryId || null,
      occurredOn: values.occurredOn,
      note: values.note,
      merchant: values.merchant || null,
      photoUri: values.photoUri,
      recurringRuleId: initial?.recurringRuleId ?? null,
    }),
  );

  return (
    <Screen
      inset={false}
      footer={
        <View style={styles.footer}>
          {onDelete ? <Button label={t('common.delete')} variant="danger" icon="trash-can-outline" onPress={onDelete} testID="delete-transaction" /> : null}
          <Button label={t('common.save')} icon="check" onPress={() => void submit()} loading={saving} style={styles.save} testID="save-transaction" />
        </View>
      }
    >
      <Stack.Screen options={{ title }} />

      {receipt ? (
        <View style={[styles.notice, { backgroundColor: colors.warningSoft }]}>
          <AppText variant="caption" tone="warning" weight="600">
            {t('transaction.fromReceipt')}
          </AppText>
          {mismatch ? (
            <AppText variant="caption" tone="warning">
              {t('transaction.currencyMismatch', { receipt: mismatch, wallet: currency })}
            </AppText>
          ) : null}
        </View>
      ) : null}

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

      <Controller
        control={control}
        name="amount"
        render={({ field }) => (
          <View style={styles.amountBlock}>
            <AmountDisplay value={field.value} currency={currency} decimalSeparator={format.decimalSeparator} kind={kind} label={t('transaction.amount')} />
            {formState.errors.amount ? (
              <AppText variant="caption" tone="danger" align="center" role="alert">
                {errorText(formState.errors.amount.message)}
              </AppText>
            ) : null}
            <AmountKeypad value={field.value} currency={currency} decimalSeparator={format.decimalSeparator} onChange={field.onChange} />
          </View>
        )}
      />

      <View style={styles.section}>
        <FieldLabel>{t('transaction.category')}</FieldLabel>
        <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={t('transaction.category')}>
          {visibleCategories.map((category) => (
            <Chip
              key={category.id}
              label={category.name}
              icon={category.icon as IconName}
              color={category.color}
              selected={category.id === categoryId}
              onPress={() => setValue('categoryId', category.id, { shouldValidate: formState.isSubmitted })}
            />
          ))}
        </View>
        {formState.errors.categoryId ? (
          <AppText variant="caption" tone="danger" role="alert">
            {errorText(formState.errors.categoryId.message)}
          </AppText>
        ) : null}
      </View>

      <View style={styles.section}>
        <FieldLabel>{t('transaction.wallet')}</FieldLabel>
        <View style={styles.wrap}>
          {wallets.map((entry) => (
            <Chip
              key={entry.id}
              label={`${entry.name} · ${entry.currency}`}
              icon={entry.icon as IconName}
              color={entry.color}
              selected={entry.id === walletId}
              onPress={() => setValue('walletId', entry.id)}
            />
          ))}
        </View>
        {formState.errors.walletId ? (
          <AppText variant="caption" tone="danger">
            {errorText(formState.errors.walletId.message)}
          </AppText>
        ) : null}
      </View>

      <View style={styles.section}>
        <Controller
          control={control}
          name="occurredOn"
          render={({ field, fieldState }) => (
            <DateField label={t('transaction.date')} value={field.value} today={today} onChange={field.onChange} error={errorText(fieldState.error?.message)} />
          )}
        />
      </View>

      <View style={styles.section}>
        <Controller
          control={control}
          name="note"
          render={({ field, fieldState }) => (
            <TextField
              label={t('transaction.note')}
              placeholder={t('transaction.notePlaceholder')}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errorText(fieldState.error?.message)}
              maxLength={220}
              testID="note-input"
            />
          )}
        />
      </View>

      {merchant || receipt || initial?.merchant ? (
        <View style={styles.section}>
          <Controller
            control={control}
            name="merchant"
            render={({ field }) => <TextField label={t('transaction.merchant')} value={field.value} onChangeText={field.onChange} maxLength={120} />}
          />
        </View>
      ) : null}

      <View style={styles.section}>
        <FieldLabel>{t('transaction.photo')}</FieldLabel>
        {photoUri ? (
          <View style={styles.photoRow}>
            <Image source={{ uri: photoUri }} style={[styles.photo, { borderColor: colors.border }]} contentFit="cover" accessibilityLabel={t('transaction.photo')} />
            <IconButton icon="close" label={t('transaction.removePhoto')} onPress={() => setValue('photoUri', null)} filled />
          </View>
        ) : (
          <View style={styles.wrap}>
            {onPickPhoto ? (
              <Button
                label={t('transaction.addPhoto')}
                icon="image-plus"
                variant="secondary"
                compact
                onPress={async () => {
                  const uri = await onPickPhoto();
                  if (uri) setValue('photoUri', uri);
                }}
              />
            ) : null}
            {onScan && !initial ? <Button label={t('transaction.scan')} icon="receipt-text-outline" variant="secondary" compact onPress={onScan} /> : null}
          </View>
        )}
      </View>

      {initial?.categoryName && !visibleCategories.some((category) => category.id === initial.categoryId) ? (
        <View style={styles.legacy}>
          <CategoryIcon icon={initial.categoryIcon} color={initial.categoryColor} size={28} />
          <AppText variant="caption" tone="muted">
            {initial.categoryName}
          </AppText>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: { borderRadius: radius.md, padding: spacing.md, gap: 4, marginBottom: spacing.md },
  amountBlock: { marginTop: spacing.md, gap: spacing.sm },
  section: { marginTop: spacing.xl },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  photo: { width: 96, height: 128, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  footer: { flexDirection: 'row', gap: spacing.md },
  save: { flex: 1 },
  legacy: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
});
