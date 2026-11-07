import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { transactionsToCsv, type ExportRow } from '@/domain/csv';

export function exportFileName(scope: string): string {
  return `fernpocket-${scope}.csv`;
}

/**
 * Writes the CSV to the cache directory and opens the share sheet (Files, Mail, Drive...).
 * The browser has no share sheet for files, so the web build downloads the file instead.
 */
export async function exportTransactionsCsv(rows: readonly ExportRow[], scope: string, dialogTitle: string): Promise<void> {
  const csv = transactionsToCsv(rows);
  const name = exportFileName(scope);

  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
    return;
  }

  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(csv);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle });
}
