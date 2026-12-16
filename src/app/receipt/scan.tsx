import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { DemoBadge, SectionHeader } from '@/components/Surfaces';
import { config, hostOf } from '@/config';
import { CameraPermissionError, pickReceiptImage, type PickSource } from '@/features/receipts/pickImage';
import { SAMPLE_RECEIPTS, sampleAsImage } from '@/features/receipts/samples';
import { ReceiptExtractionError, type ReceiptImage } from '@/features/receipts/types';
import { useServices } from '@/state/services';
import { useScan } from '@/state/scan';
import { useSettings } from '@/state/settings';
import { showToast } from '@/state/toast';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from '@/components/Icon';

export default function ScanReceiptScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { extractor } = useServices();
  const mainCurrency = useSettings((state) => state.mainCurrency);
  const setResult = useScan((state) => state.setResult);
  const [processing, setProcessing] = useState<ReceiptImage | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const read = async (image: ReceiptImage) => {
    setProcessing(image);
    abort.current = new AbortController();
    try {
      const draft = await extractor.extract(image, mainCurrency, abort.current.signal);
      setResult(image, draft);
      router.replace('/receipt/result');
    } catch (error) {
      if (abort.current.signal.aborted) return;
      if (error instanceof ReceiptExtractionError && error.code === 'unsupported-image') {
        setResult(image, null);
        router.replace('/receipt/result');
        return;
      }
      showToast({ message: t('receipt.failed', { reason: error instanceof Error ? error.message : String(error) }), tone: 'danger' });
      setProcessing(null);
    }
  };

  const pick = async (source: PickSource) => {
    try {
      const image = await pickReceiptImage(source);
      if (image) await read(image);
    } catch (error) {
      if (error instanceof CameraPermissionError) showToast({ message: t('receipt.permissionDenied'), tone: 'warning' });
      else throw error;
    }
  };

  if (processing) return <Processing image={processing} label={t('receipt.reading')} />;

  return (
    <Screen inset={false}>
      <View style={[styles.banner, { backgroundColor: extractor.mode === 'demo' ? colors.warningSoft : colors.primarySoft }]}>
        <Icon name={extractor.mode === 'demo' ? 'flask-outline' : 'cloud-check-outline'} size={20} color={extractor.mode === 'demo' ? colors.warning : colors.primary} />
        <AppText variant="caption" style={styles.bannerText} tone={extractor.mode === 'demo' ? 'warning' : 'primary'}>
          {extractor.mode === 'demo' ? t('receipt.demoBanner') : t('receipt.restBanner', { host: hostOf(config.receiptApiUrl) })}
        </AppText>
      </View>

      <View style={styles.actions}>
        <Button label={t('receipt.takePhoto')} icon="camera-outline" onPress={() => pick('camera')} style={styles.action} />
        <Button label={t('receipt.chooseImage')} icon="image-outline" variant="secondary" onPress={() => pick('library')} style={styles.action} />
      </View>

      <SectionHeader title={t('receipt.samples')} />
      <View style={styles.samples}>
        {SAMPLE_RECEIPTS.map((sample) => (
          <Pressable
            key={sample.id}
            accessibilityRole="button"
            accessibilityLabel={`${t('receipt.sampleLabel')}: ${sample.title}`}
            onPress={() => read(sampleAsImage(sample))}
            testID={`sample-${sample.id}`}
            style={({ pressed }) => [styles.sample, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.85 : 1 }]}
          >
            <Image source={sample.image} style={styles.sampleImage} contentFit="cover" contentPosition="top" accessibilityLabel={sample.title} />
            <View style={styles.sampleText}>
              <DemoBadge label={t('receipt.sampleLabel')} />
              <AppText variant="caption" weight="600" numberOfLines={2}>
                {sample.title}
              </AppText>
            </View>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

function Processing({ image, label }: { image: ReceiptImage; label: string }) {
  const { colors } = useTheme();
  const position = useSharedValue(0);
  useEffect(() => {
    position.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [position]);
  const line = useAnimatedStyle(() => ({ top: `${position.get() * 100}%` }));

  return (
    <View style={[styles.processing, { backgroundColor: colors.background }]} accessibilityLiveRegion="polite" accessibilityLabel={label}>
      <View style={[styles.preview, { borderColor: colors.border }]}>
        <Image source={{ uri: image.uri }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" accessibilityLabel={label} />
        <Animated.View style={[styles.scanLine, { backgroundColor: colors.accent }, line]} />
      </View>
      <ActivityIndicator color={colors.primary} />
      <AppText>{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', gap: spacing.sm, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md, alignItems: 'flex-start' },
  bannerText: { flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.lg },
  action: { flexGrow: 1, flexBasis: 160 },
  samples: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  sample: { width: '47%', flexGrow: 1, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  sampleImage: { width: '100%', height: 150 },
  sampleText: { padding: spacing.md, gap: spacing.xs },
  processing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
  preview: { width: 220, height: 300, borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  scanLine: { position: 'absolute', left: 0, right: 0, height: 3, opacity: 0.85 },
});
