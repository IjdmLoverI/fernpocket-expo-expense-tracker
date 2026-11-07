import type { CurrencyCode } from './money';
import type { LocalDate } from './date';
import type { Frequency } from './recurrence';

export type TransactionKind = 'expense' | 'income';

export interface Wallet {
  id: string;
  name: string;
  currency: CurrencyCode;
  icon: string;
  color: string;
  openingBalanceMinor: number;
  archived: boolean;
  sortOrder: number;
}

export interface WalletWithBalance extends Wallet {
  balanceMinor: number;
}

export interface Category {
  id: string;
  name: string;
  kind: TransactionKind;
  icon: string;
  color: string;
  sortOrder: number;
}

export interface Transaction {
  id: string;
  walletId: string;
  categoryId: string | null;
  kind: TransactionKind;
  amountMinor: number;
  currency: CurrencyCode;
  occurredOn: LocalDate;
  note: string;
  merchant: string | null;
  photoUri: string | null;
  recurringRuleId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A transaction joined with what list rows need to render it. */
export interface TransactionView extends Transaction {
  categoryName: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
  walletName: string;
}

export interface TransactionInput {
  walletId: string;
  categoryId: string | null;
  kind: TransactionKind;
  amountMinor: number;
  occurredOn: LocalDate;
  note: string;
  merchant?: string | null;
  photoUri?: string | null;
  recurringRuleId?: string | null;
}

export interface Budget {
  id: string;
  /** null for an overall budget that covers every expense category. */
  categoryId: string | null;
  currency: CurrencyCode;
  limitMinor: number;
  alertThreshold: number;
}

export interface BudgetInput {
  categoryId: string | null;
  currency: CurrencyCode;
  limitMinor: number;
  alertThreshold: number;
}

export interface RecurringRuleRecord {
  id: string;
  walletId: string;
  categoryId: string | null;
  kind: TransactionKind;
  amountMinor: number;
  note: string;
  frequency: Frequency;
  interval: number;
  startDate: LocalDate;
  endDate: LocalDate | null;
  lastGeneratedOn: LocalDate | null;
  paused: boolean;
}

export type RecurringRuleInput = Omit<RecurringRuleRecord, 'id' | 'lastGeneratedOn'>;

export interface TransactionFilter {
  search?: string;
  kind?: TransactionKind;
  walletId?: string;
  categoryIds?: string[];
  from?: LocalDate;
  to?: LocalDate;
  limit?: number;
}
