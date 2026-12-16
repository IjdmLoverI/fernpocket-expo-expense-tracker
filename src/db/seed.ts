import { addDays, monthKeyOf, monthStart, shiftMonth, type LocalDate } from '@/domain/date';
import type { CurrencyCode } from '@/domain/money';
import type { TransactionKind } from '@/domain/types';
import type { Repositories } from './database';

export type SeedLanguage = 'en' | 'uk';

interface DefaultCategory {
  id: string;
  kind: TransactionKind;
  icon: string;
  color: string;
  name: Record<SeedLanguage, string>;
}

/** Stable ids let the receipt parser's category hints and the demo data point at the same rows in every install. */
export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = [
  { id: 'cat-groceries', kind: 'expense', icon: 'cart-outline', color: '#2F9E44', name: { en: 'Groceries', uk: 'Продукти' } },
  { id: 'cat-dining', kind: 'expense', icon: 'silverware-fork-knife', color: '#E8590C', name: { en: 'Cafés & dining', uk: 'Кафе й ресторани' } },
  { id: 'cat-transport', kind: 'expense', icon: 'bus', color: '#1971C2', name: { en: 'Transport', uk: 'Транспорт' } },
  { id: 'cat-housing', kind: 'expense', icon: 'home-outline', color: '#7048E8', name: { en: 'Housing', uk: 'Житло' } },
  { id: 'cat-utilities', kind: 'expense', icon: 'flash-outline', color: '#E67700', name: { en: 'Utilities', uk: 'Комунальні' } },
  { id: 'cat-health', kind: 'expense', icon: 'medical-bag', color: '#E03131', name: { en: 'Health', uk: "Здоров'я" } },
  { id: 'cat-entertainment', kind: 'expense', icon: 'movie-open-outline', color: '#C2255C', name: { en: 'Entertainment', uk: 'Розваги' } },
  { id: 'cat-shopping', kind: 'expense', icon: 'shopping-outline', color: '#0C8599', name: { en: 'Shopping', uk: 'Покупки' } },
  { id: 'cat-travel', kind: 'expense', icon: 'airplane', color: '#3B5BDB', name: { en: 'Travel', uk: 'Подорожі' } },
  { id: 'cat-other', kind: 'expense', icon: 'dots-horizontal-circle-outline', color: '#868E96', name: { en: 'Other', uk: 'Інше' } },
  { id: 'cat-salary', kind: 'income', icon: 'briefcase-outline', color: '#2B8A3E', name: { en: 'Salary', uk: 'Зарплата' } },
  { id: 'cat-freelance', kind: 'income', icon: 'laptop', color: '#1098AD', name: { en: 'Freelance', uk: 'Фриланс' } },
  { id: 'cat-gifts', kind: 'income', icon: 'gift-outline', color: '#D6336C', name: { en: 'Gifts', uk: 'Подарунки' } },
  { id: 'cat-other-income', kind: 'income', icon: 'cash-plus', color: '#5F3DC4', name: { en: 'Other income', uk: 'Інші доходи' } },
];

export async function seedDefaultCategories(repos: Repositories, language: SeedLanguage): Promise<void> {
  const existing = new Set((await repos.categories.list()).map((category) => category.id));
  for (const category of DEFAULT_CATEGORIES) {
    if (existing.has(category.id)) continue;
    await repos.categories.create(
      { name: category.name[language], kind: category.kind, icon: category.icon, color: category.color },
      category.id,
    );
  }
}

/** Small deterministic PRNG (mulberry32) so the demo ledger looks the same on every device and in screenshots. */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface DemoSpend {
  categoryId: string;
  perMonth: number;
  minMinor: number;
  maxMinor: number;
  notes: Record<SeedLanguage, string[]>;
}

const DEMO_SPENDING: readonly DemoSpend[] = [
  { categoryId: 'cat-groceries', perMonth: 9, minMinor: 18_000, maxMinor: 120_000, notes: { en: ['Weekly shop', 'Greenhill Market', 'Fruit & veg'], uk: ['Закупи на тиждень', 'Зелений пагорб', 'Овочі й фрукти'] } },
  { categoryId: 'cat-dining', perMonth: 6, minMinor: 9_000, maxMinor: 65_000, notes: { en: ['Brightbean Coffee', 'Lunch with team', 'Pizza night'], uk: ['Кава в Brightbean', 'Обід з командою', 'Вечір піци'] } },
  { categoryId: 'cat-transport', perMonth: 5, minMinor: 3_000, maxMinor: 140_000, notes: { en: ['Metro pass', 'Taxi home', 'Northline Fuel'], uk: ['Проїзний', 'Таксі додому', 'Пальне Northline'] } },
  { categoryId: 'cat-entertainment', perMonth: 2, minMinor: 20_000, maxMinor: 90_000, notes: { en: ['Cinema', 'Concert tickets'], uk: ['Кіно', 'Квитки на концерт'] } },
  { categoryId: 'cat-health', perMonth: 1, minMinor: 15_000, maxMinor: 80_000, notes: { en: ['Pharmacy'], uk: ['Аптека'] } },
  { categoryId: 'cat-shopping', perMonth: 2, minMinor: 40_000, maxMinor: 260_000, notes: { en: ['New sneakers', 'Home goods'], uk: ['Нові кросівки', 'Для дому'] } },
];

export interface DemoSeedOptions {
  language: SeedLanguage;
  currency: CurrencyCode;
  today: LocalDate;
}

/** Fills an empty install with three months of plausible history, budgets and recurring payments. */
export async function seedDemoData(repos: Repositories, { language, currency, today }: DemoSeedOptions): Promise<void> {
  const next = random(20261107);
  const pick = <T,>(items: readonly T[]) => items[Math.floor(next() * items.length)];
  const scale = currency === 'UAH' ? 1 : currency === 'JPY' ? 0.04 : 0.025;
  const amount = (min: number, max: number) => Math.max(100, Math.round((min + next() * (max - min)) * scale / 100) * 100);

  const main = await repos.wallets.create({
    name: language === 'uk' ? 'Основна картка' : 'Main card',
    currency,
    icon: 'credit-card-outline',
    color: '#2B8A3E',
    openingBalanceMinor: amount(1_500_000, 1_500_000),
  });
  const cash = await repos.wallets.create({
    name: language === 'uk' ? 'Готівка' : 'Cash',
    currency,
    icon: 'cash',
    color: '#E67700',
    openingBalanceMinor: amount(900_000, 900_000),
  });
  await repos.wallets.create({
    name: language === 'uk' ? 'Заощадження в EUR' : 'EUR savings',
    currency: 'EUR',
    icon: 'piggy-bank-outline',
    color: '#1971C2',
    openingBalanceMinor: 120_000,
  });

  const thisMonth = monthKeyOf(today);
  for (let offset = -2; offset <= 0; offset += 1) {
    const month = shiftMonth(thisMonth, offset);
    const first = monthStart(month);
    const lastDay = offset === 0 ? Number(today.slice(8, 10)) : 28;

    await repos.transactions.create({
      walletId: main,
      categoryId: 'cat-salary',
      kind: 'income',
      amountMinor: amount(5_200_000, 5_200_000),
      occurredOn: first,
      note: language === 'uk' ? 'Зарплата, Fernleaf Studio' : 'Salary, Fernleaf Studio',
    });

    for (const spend of DEMO_SPENDING) {
      const count = Math.max(1, Math.round(spend.perMonth * (lastDay / 28)));
      for (let i = 0; i < count; i += 1) {
        const day = 1 + Math.floor(next() * lastDay);
        await repos.transactions.create({
          walletId: next() < 0.85 ? main : cash,
          categoryId: spend.categoryId,
          kind: 'expense',
          amountMinor: amount(spend.minMinor, spend.maxMinor),
          occurredOn: addDays(first, day - 1),
          note: pick(spend.notes[language]),
        });
      }
    }
  }

  const budgets = [
    { categoryId: null, limit: 4_000_000, alertThreshold: 80 },
    { categoryId: 'cat-groceries', limit: 800_000, alertThreshold: 80 },
    { categoryId: 'cat-dining', limit: 250_000, alertThreshold: 75 },
    { categoryId: 'cat-entertainment', limit: 150_000, alertThreshold: 90 },
  ];
  for (const budget of budgets) {
    await repos.budgets.create({ categoryId: budget.categoryId, currency, limitMinor: amount(budget.limit, budget.limit), alertThreshold: budget.alertThreshold });
  }

  // Early in a month the random history looks idle, so top up a few categories to show every
  // budget state on the demo: one on track, one close to the limit, one over.
  const targets: { categoryId: string; share: number; note: Record<SeedLanguage, string> }[] = [
    { categoryId: 'cat-groceries', share: 0.46, note: { en: 'Weekly shop', uk: 'Закупи на тиждень' } },
    { categoryId: 'cat-dining', share: 0.86, note: { en: 'Dinner at Olive & Ember', uk: 'Вечеря в Olive & Ember' } },
    { categoryId: 'cat-entertainment', share: 1.08, note: { en: 'Concert tickets', uk: 'Квитки на концерт' } },
  ];
  const sums = await repos.transactions.expenseSums(thisMonth);
  for (const target of targets) {
    const budget = budgets.find((entry) => entry.categoryId === target.categoryId)!;
    const spent = sums.find((row) => row.categoryId === target.categoryId && row.currency === currency)?.totalMinor ?? 0;
    const missing = Math.round((amount(budget.limit, budget.limit) * target.share - spent) / 100) * 100;
    if (missing <= 0) continue;
    await repos.transactions.create({
      walletId: main,
      categoryId: target.categoryId,
      kind: 'expense',
      amountMinor: missing,
      occurredOn: addDays(today, -1) >= monthStart(thisMonth) ? addDays(today, -1) : today,
      note: target.note[language],
    });
  }

  const rentStart = monthStart(shiftMonth(thisMonth, -2));
  await repos.recurring.create({
    walletId: main,
    categoryId: 'cat-housing',
    kind: 'expense',
    amountMinor: amount(1_800_000, 1_800_000),
    note: language === 'uk' ? 'Оренда квартири' : 'Apartment rent',
    frequency: 'monthly',
    interval: 1,
    startDate: addDays(rentStart, 4),
    endDate: null,
    paused: false,
  });
  await repos.recurring.create({
    walletId: main,
    categoryId: 'cat-entertainment',
    kind: 'expense',
    amountMinor: amount(29_900, 29_900),
    note: language === 'uk' ? 'Підписка на музику' : 'Music subscription',
    frequency: 'monthly',
    interval: 1,
    startDate: addDays(rentStart, 11),
    endDate: null,
    paused: false,
  });
  await repos.recurring.materializeDue(today);
}
