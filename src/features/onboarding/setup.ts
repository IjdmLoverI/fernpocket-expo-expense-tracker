import { clearAllData, type Repositories } from '@/db/database';
import { seedDefaultCategories, seedDemoData } from '@/db/seed';
import type { LocalDate } from '@/domain/date';
import type { CurrencyCode } from '@/domain/money';
import type { Language } from '@/i18n';
import { WALLET_COLORS } from '@/theme/tokens';

export interface OnboardingChoices {
  language: Language;
  currency: CurrencyCode;
  walletName: string;
  openingBalanceMinor: number;
  withDemo: boolean;
  today: LocalDate;
}

/** Creates the first wallet and default categories, or a whole demo ledger. */
export async function completeOnboarding(repos: Repositories, choices: OnboardingChoices): Promise<void> {
  await seedDefaultCategories(repos, choices.language);
  if (choices.withDemo) {
    await seedDemoData(repos, { language: choices.language, currency: choices.currency, today: choices.today });
    return;
  }
  if ((await repos.wallets.count()) === 0) {
    await repos.wallets.create({
      name: choices.walletName.trim() || 'Main card',
      currency: choices.currency,
      icon: 'credit-card-outline',
      color: WALLET_COLORS[0],
      openingBalanceMinor: choices.openingBalanceMinor,
    });
  }
}

/** Settings → erase or refill with demo data. Preferences survive because they live in the settings store. */
export async function resetLedger(
  repos: Repositories,
  options: { withDemo: boolean; language: Language; currency: CurrencyCode; today: LocalDate },
): Promise<void> {
  const keep = await repos.settings.get('settings');
  await clearAllData(repos.db);
  if (keep) await repos.settings.set('settings', keep);
  if (options.withDemo) {
    await seedDefaultCategories(repos, options.language);
    await seedDemoData(repos, { language: options.language, currency: options.currency, today: options.today });
  }
}
