import { Image } from 'expo-image';
import { Redirect, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { Card, DemoBadge, Divider } from '@/components/Surfaces';
import { config, hostOf } from '@/config';
import { DEFAULT_CATEGORIES } from '@/db/seed';
import { useFormat } from '@/hooks/useFormat';
import { useScan } from '@/state/scan';
import { useSettings } from '@/state/settings';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export default function ReceiptResultScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const format = useFormat();
  const language = useSettings((state) => state.language);
  const { image, draft } = useScan();

  if (!image) return <Redirect href="/receipt/scan" />;

  const currency = draft?.currency ?? null;
  const hintName = draft?.categoryHint
    ? DEFAULT_CATEGORIES.find((category) => category.id === `cat-${draft.categoryHint}`)?.name[language] ?? draft.categoryHint
    : null;
  const notFound = t('receipt.notFound');

  const fields: [string, string | null, string?][] = draft
    ? [
        [t('receipt.merchant'), draft.merchant],
        [t('receipt.date'), draft.occurredOn ? format.dayFull(draft.occurredOn) : null],
        [t('receipt.total'), draft.totalMinor !== null && currency ? format.money(draft.totalMinor, currency) : null, 'receipt-total'],
        [t('receipt.currency'), currency],
        [t('receipt.category'), hintName],
      ]
    : [];

  return (
    <Screen
      inset={false}
      footer={
        <View style={styles.footer}>
          <Button label={t('receipt.tryAnother')} variant="secondary" icon="camera-retake-outline" onPress={() => router.replace('/receipt/scan')} />
          <Button
            label={draft ? t('receipt.useDetails') : t('receipt.continueManually')}
            icon="arrow-right"
            style={styles.grow}
            onPress={() => router.replace('/transaction/new?fromReceipt=1')}
            testID="use-receipt"
          />
        </View>
      }
    >
      {draft?.source === 'demo' ? <DemoBadge label={t('receipt.demoExtraction')} /> : null}
      {draft?.source === 'rest' ? (
        <AppText variant="caption" tone="muted">
          {t('receipt.restExtraction', { host: hostOf(config.receiptApiUrl) })}
        </AppText>
      ) : null}

      <View style={styles.top}>
        <Image source={{ uri: image.uri }} style={[styles.image, { borderColor: colors.border }]} contentFit="cover" contentPosition="top" accessibilityLabel={t('transaction.photo')} />
        {draft ? (
          <View style={styles.confidence}>
            <AppText variant="caption" tone="muted">
              {t('receipt.confidence')}
            </AppText>
            <AppText variant="title" tabular testID="receipt-confidence">
              {t('receipt.confidenceValue', { value: Math.round(draft.confidence * 100) })}
            </AppText>
            <ProgressBar ratio={draft.confidence} status={draft.confidence >= 0.8 ? 'ok' : 'warning'} label={t('receipt.confidence')} />
          </View>
        ) : (
          <AppText tone="muted" style={styles.grow}>
            {t('receipt.unsupported')}
          </AppText>
        )}
      </View>

      {draft ? (
        <Card padded={false} style={styles.card}>
          {fields.map(([label, value, testID], index) => (
            <View key={label}>
              {index > 0 ? <Divider /> : null}
              <View style={styles.field}>
                <AppText tone="muted">{label}</AppText>
                <AppText weight="600" tone={value ? 'default' : 'muted'} testID={testID} style={styles.value} align="right">
                  {value ?? notFound}
                </AppText>
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      {draft && draft.items.length > 0 && currency ? (
        <Card style={styles.card}>
          <AppText variant="headline">{t('receipt.items')}</AppText>
          {draft.items.map((item, index) => (
            <View key={`${item.name}-${index}`} style={styles.item}>
              <AppText style={styles.grow}>{item.name}</AppText>
              <AppText tabular>{format.money(item.amountMinor, currency)}</AppText>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  top: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.lg, alignItems: 'center' },
  image: { width: 110, height: 150, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  confidence: { flex: 1, gap: spacing.xs },
  card: { marginTop: spacing.lg, gap: spacing.sm },
  field: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: 48 },
  value: { flex: 1 },
  item: { flexDirection: 'row', gap: spacing.md },
  footer: { flexDirection: 'row', gap: spacing.md },
});
