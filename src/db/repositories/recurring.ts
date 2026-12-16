import type { LocalDate } from '@/domain/date';
import { dueOccurrences, nextOccurrenceAfter, type Frequency } from '@/domain/recurrence';
import type { RecurringRuleInput, RecurringRuleRecord, TransactionKind } from '@/domain/types';
import { timestamp, type RepoContext } from '../context';
import type { TransactionsRepository } from './transactions';

interface RuleRow {
  id: string;
  wallet_id: string;
  category_id: string | null;
  kind: TransactionKind;
  amount_minor: number;
  note: string;
  frequency: Frequency;
  interval_count: number;
  start_date: string;
  end_date: string | null;
  last_generated_on: string | null;
  paused: number;
}

export interface RecurringRuleView extends RecurringRuleRecord {
  nextDate: LocalDate | null;
}

function toRule(row: RuleRow): RecurringRuleRecord {
  return {
    id: row.id,
    walletId: row.wallet_id,
    categoryId: row.category_id,
    kind: row.kind,
    amountMinor: row.amount_minor,
    note: row.note,
    frequency: row.frequency,
    interval: row.interval_count,
    startDate: row.start_date,
    endDate: row.end_date,
    lastGeneratedOn: row.last_generated_on,
    paused: row.paused === 1,
  };
}

function nextDateOf(rule: RecurringRuleRecord): LocalDate | null {
  if (rule.paused) return null;
  return rule.lastGeneratedOn ? nextOccurrenceAfter(rule, rule.lastGeneratedOn) : rule.startDate;
}

export function recurringRepository(ctx: RepoContext, transactions: TransactionsRepository) {
  const { db } = ctx;

  return {
    async list(): Promise<RecurringRuleView[]> {
      const rows = await db.all<RuleRow>('SELECT * FROM recurring_rules WHERE deleted_at IS NULL ORDER BY start_date');
      return rows.map(toRule).map((rule) => ({ ...rule, nextDate: nextDateOf(rule) }));
    },

    async get(id: string): Promise<RecurringRuleRecord | null> {
      const row = await db.first<RuleRow>('SELECT * FROM recurring_rules WHERE id = ? AND deleted_at IS NULL', [id]);
      return row ? toRule(row) : null;
    },

    async create(input: RecurringRuleInput): Promise<string> {
      const id = ctx.newId();
      const now = timestamp(ctx);
      await db.run(
        `INSERT INTO recurring_rules
          (id, wallet_id, category_id, kind, amount_minor, note, frequency, interval_count, start_date, end_date, paused, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          input.walletId,
          input.categoryId,
          input.kind,
          input.amountMinor,
          input.note.trim(),
          input.frequency,
          input.interval,
          input.startDate,
          input.endDate,
          input.paused ? 1 : 0,
          now,
          now,
        ],
      );
      return id;
    },

    async update(id: string, input: RecurringRuleInput): Promise<void> {
      await db.run(
        `UPDATE recurring_rules SET wallet_id = ?, category_id = ?, kind = ?, amount_minor = ?, note = ?, frequency = ?,
           interval_count = ?, start_date = ?, end_date = ?, paused = ?, updated_at = ?
         WHERE id = ?`,
        [
          input.walletId,
          input.categoryId,
          input.kind,
          input.amountMinor,
          input.note.trim(),
          input.frequency,
          input.interval,
          input.startDate,
          input.endDate,
          input.paused ? 1 : 0,
          timestamp(ctx),
          id,
        ],
      );
    },

    async remove(id: string): Promise<void> {
      const now = timestamp(ctx);
      await db.run('UPDATE recurring_rules SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
    },

    /**
     * Writes every occurrence that is due by `today` and advances each rule's watermark in the
     * same transaction, so running it twice (or after a crash) never duplicates a payment.
     */
    async materializeDue(today: LocalDate): Promise<number> {
      const rows = await db.all<RuleRow>('SELECT * FROM recurring_rules WHERE deleted_at IS NULL AND paused = 0');
      let created = 0;
      for (const rule of rows.map(toRule)) {
        const dates = dueOccurrences(rule, rule.lastGeneratedOn, today);
        if (dates.length === 0) continue;
        await db.transaction(async () => {
          const currency = await transactions.walletCurrency(rule.walletId);
          for (const occurredOn of dates) {
            await transactions.insertRaw(
              {
                walletId: rule.walletId,
                categoryId: rule.categoryId,
                kind: rule.kind,
                amountMinor: rule.amountMinor,
                occurredOn,
                note: rule.note,
                recurringRuleId: rule.id,
              },
              currency,
            );
          }
          await db.run('UPDATE recurring_rules SET last_generated_on = ?, updated_at = ? WHERE id = ?', [
            dates[dates.length - 1],
            timestamp(ctx),
            rule.id,
          ]);
        });
        created += dates.length;
      }
      return created;
    },
  };
}

export type RecurringRepository = ReturnType<typeof recurringRepository>;
