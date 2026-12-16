import { zodResolver } from '@hookform/resolvers/zod';
import { Stack } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { Button, type IconName } from '@/components/Button';
import { FieldLabel, SegmentedControl, TextField } from '@/components/Inputs';
import { Screen } from '@/components/Screen';
import type { CategoryInput } from '@/db/repositories/categories';
import type { Category } from '@/domain/types';
import { ColorPicker } from '@/features/wallets/WalletForm';
import { CATEGORY_COLORS, CATEGORY_ICONS, radius, spacing, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from '@/components/Icon';

const schema = z.object({
  name: z.string().trim().min(1).max(40),
  kind: z.enum(['expense', 'income']),
  icon: z.string(),
  color: z.string(),
});

interface CategoryFormProps {
  title: string;
  initial?: Category | null;
  saving?: boolean;
  onSubmit: (input: CategoryInput) => void;
  onDelete?: () => void;
}

export function CategoryForm({ title, initial, saving, onSubmit, onDelete }: CategoryFormProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { control, handleSubmit, setValue } = useForm<CategoryInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initial?.name ?? '',
      kind: initial?.kind ?? 'expense',
      icon: initial?.icon ?? CATEGORY_ICONS[0],
      color: initial?.color ?? CATEGORY_COLORS[0],
    },
  });
  const icon = useWatch({ control, name: 'icon' });
  const color = useWatch({ control, name: 'color' });

  return (
    <Screen
      inset={false}
      footer={
        <View style={styles.footer}>
          {onDelete ? <Button label={t('common.delete')} variant="danger" icon="trash-can-outline" onPress={onDelete} /> : null}
          <Button label={t('common.save')} icon="check" onPress={() => void handleSubmit(onSubmit)()} loading={saving} style={styles.save} />
        </View>
      }
    >
      <Stack.Screen options={{ title }} />
      <View style={styles.section}>
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField label={t('categories.name')} value={field.value} onChangeText={field.onChange} error={fieldState.error ? t('categories.nameError') : undefined} maxLength={40} />
          )}
        />
      </View>
      <View style={styles.section}>
        <FieldLabel>{t('categories.kind')}</FieldLabel>
        <Controller
          control={control}
          name="kind"
          render={({ field }) => (
            <SegmentedControl
              label={t('categories.kind')}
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
        <FieldLabel>{t('categories.icon')}</FieldLabel>
        <View style={styles.wrap}>
          {CATEGORY_ICONS.map((name) => (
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
        <FieldLabel>{t('categories.color')}</FieldLabel>
        <ColorPicker value={color} colors={CATEGORY_COLORS} onChange={(value) => setValue('color', value)} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.xl },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatch: {
    width: touchTarget.comfortable,
    height: touchTarget.comfortable,
    borderRadius: radius.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { flexDirection: 'row', gap: spacing.md },
  save: { flex: 1 },
});
