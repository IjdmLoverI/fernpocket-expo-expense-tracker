/**
 * Build-time configuration. Expo inlines EXPO_PUBLIC_* variables into the bundle, so they
 * must be read with literal property access and must never hold secrets: anything here
 * ships inside the app. Provider keys live on the receipt proxy server instead.
 */
export interface AppConfig {
  receiptApiUrl: string;
  receiptApiToken: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export const config: AppConfig = {
  receiptApiUrl: process.env.EXPO_PUBLIC_RECEIPT_API_URL ?? '',
  receiptApiToken: process.env.EXPO_PUBLIC_RECEIPT_API_TOKEN ?? '',
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
};

export function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
