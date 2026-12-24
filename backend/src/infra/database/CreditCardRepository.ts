import type { CreditCard as CreditCardRow } from '@prisma/client';

import {
  endOfMonth,
  formatCalendarDay,
  formatCalendarMonth,
  parseCalendarMonth
} from '@/domain/CalendarDay';
import { cardDueDateOf } from '@/domain/CardStatement';
import {
  cardLimitUsageOf,
  summarizeCardStatements,
  summarizeStatementPayments,
  type StatementCurrencyTotal,
  type StatementExpenseInput,
  type StatementSummary
} from '@/domain/CardStatementSummary';
import { expenseStatusOf } from '@/domain/ExpenseSettlement';
import type {
  CalendarMonth,
  CardBrand,
  CreditCard,
  Expense,
  PaymentMethod
} from '@/domain/models';

import { recordExpensePaymentInTx } from './ExpensePaymentHelpers';
import {
  changesOf,
  impreciseFieldOf,
  installmentCountsOf,
  OPEN_EXPENSE_WHERE,
  recordFinanceEvent,
  toExpense,
  UNPAID_EXPENSE_WHERE
} from './FinanceRecords';
import { PrismaClient } from './PrismaClient';

const toCreditCard = (
  row: CreditCardRow,
  unpaidBillCount: number,
  usage: ReturnType<typeof cardLimitUsageOf>
): CreditCard => ({
  id: row.id,
  name: row.name,
  lastFourDigits: row.lastFourDigits,
  brand: row.brand,
  closingDay: row.closingDay,
  dueDay: row.dueDay,
  creditLimit: row.creditLimit === null ? null : row.creditLimit.toFixed(),
  currency: row.currency,
  unpaidBillCount,
  committedLimit: usage.committedLimit,
  availableLimit: usage.availableLimit,
  limitUsageRatio: usage.limitUsageRatio,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt
});

export type CardStatementsOverview = {
  card: CreditCard;
  statements: Array<StatementSummary>;
  selectedMonth: CalendarMonth;
  items: Array<Expense>;
};

export class CreditCardRepository {
  private static INSTANCE: CreditCardRepository;
  private prismaClient: PrismaClient;

  private constructor() {
    this.prismaClient = PrismaClient.getInstance();
  }

  static getInstance() {
    if (!CreditCardRepository.INSTANCE)
      CreditCardRepository.INSTANCE = new CreditCardRepository();

    return CreditCardRepository.INSTANCE;
  }

  async getAll(userId: string): Promise<Array<CreditCard>> {
    const rows = await this.prismaClient.creditCard.findMany({
      where: { userId, deletedAt: null },
      orderBy: [{ name: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }]
    });

    if (rows.length === 0) return [];

    const cardIds = rows.map(({ id }) => id);
    const [groups, openRows] = await Promise.all([
      this.prismaClient.expense.groupBy({
        by: ['creditCardId'],
        where: {
          userId,
          creditCardId: { in: cardIds },
          ...UNPAID_EXPENSE_WHERE
        },
        _count: { _all: true }
      }),
      this.prismaClient.expense.findMany({
        where: {
          userId,
          creditCardId: { in: cardIds },
          ...OPEN_EXPENSE_WHERE
        },
        select: {
          creditCardId: true,
          currency: true,
          amount: true,
          settledAmount: true
        }
      })
    ]);
    const counts = new Map(
      groups.map(({ creditCardId, _count }) => [creditCardId, _count._all])
    );
    const openByCard = Map.groupBy(
      openRows,
      ({ creditCardId }) => creditCardId ?? ''
    );

    return rows.map((row) => {
      const openExpenses = (openByCard.get(row.id) ?? []).map((item) => ({
        currency: item.currency,
        outstandingAmount: item.amount.minus(item.settledAmount).toFixed()
      }));
      const usage = cardLimitUsageOf(
        row.creditLimit === null ? null : row.creditLimit.toFixed(),
        openExpenses,
        row.currency
      );

      return toCreditCard(row, counts.get(row.id) ?? 0, usage);
    });
  }

  async add(params: CreditCardRepository.AddParams) {
    const row = await this.prismaClient.creditCard.create({ data: params });

    return row.id;
  }

  async update(
    params: CreditCardRepository.UpdateParams
  ): Promise<CreditCardRepository.Write> {
    const { id, userId, ...patch } = params;

    return this.prismaClient.runSerializable<CreditCardRepository.Write>(
      async (transactionClient) => {
        const current = await transactionClient.creditCard.findFirst({
          where: { id, userId, deletedAt: null }
        });

        if (!current) return { outcome: 'not-found' };

        const effectiveCurrency = patch.currency ?? current.currency;
        const effectiveLimit =
          patch.creditLimit !== undefined
            ? patch.creditLimit
            : current.creditLimit === null
              ? null
              : current.creditLimit.toFixed();
        const impreciseField = impreciseFieldOf(
          { creditLimit: effectiveLimit },
          effectiveCurrency
        );

        if (impreciseField !== null)
          return { outcome: 'imprecise-amount', field: impreciseField };

        const cycle = {
          closingDay: patch.closingDay ?? current.closingDay,
          dueDay: patch.dueDay ?? current.dueDay
        };

        if (cycle.closingDay === cycle.dueDay) return { outcome: 'same-days' };

        await transactionClient.creditCard.update({
          where: { id },
          data: patch
        });

        if (
          cycle.closingDay === current.closingDay &&
          cycle.dueDay === current.dueDay
        )
          return { outcome: 'written', movedBills: 0 };

        const bills = await transactionClient.expense.findMany({
          where: { userId, creditCardId: id, ...UNPAID_EXPENSE_WHERE },
          select: { id: true, dueDate: true, originalDueDate: true }
        });
        let movedBills = 0;

        for (const bill of bills) {
          if (bill.originalDueDate === null) continue;

          const dueDate = cardDueDateOf(cycle, bill.originalDueDate);

          if (dueDate.getTime() === bill.dueDate.getTime()) continue;

          await transactionClient.expense.update({
            where: { id: bill.id },
            data: { dueDate }
          });
          await recordFinanceEvent(transactionClient, {
            userId,
            recordType: 'EXPENSE',
            recordId: bill.id,
            type: 'UPDATED',
            changes: changesOf(bill, { dueDate })
          });
          movedBills += 1;
        }

        return { outcome: 'written', movedBills };
      }
    );
  }

  async delete(
    params: CreditCardRepository.GetByIdParams
  ): Promise<CreditCardRepository.DeleteWrite> {
    const { id, userId } = params;

    const { count } = await this.prismaClient.creditCard.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() }
    });

    return count === 0 ? { outcome: 'not-found' } : { outcome: 'written' };
  }

  async getStatements(
    params: CreditCardRepository.GetStatementsParams
  ): Promise<CardStatementsOverview | null> {
    const { id, userId, month, today } = params;

    const row = await this.prismaClient.creditCard.findFirst({
      where: { id, userId, deletedAt: null }
    });

    if (!row) return null;

    const summaryRows = await this.prismaClient.expense.findMany({
      where: { userId, creditCardId: id, cancelledAt: null },
      select: {
        dueDate: true,
        currency: true,
        amount: true,
        settledAmount: true,
        settledOn: true,
        cancelledAt: true
      }
    });

    const summaryExpenses: Array<StatementExpenseInput> = summaryRows.map(
      (expense) => ({
        cancelledAt: expense.cancelledAt,
        dueDate: formatCalendarDay(expense.dueDate),
        currency: expense.currency,
        amount: expense.amount.toFixed(),
        settledAmount: expense.settledAmount.toFixed(),
        outstandingAmount: expense.amount
          .minus(expense.settledAmount)
          .toFixed(),
        status: expenseStatusOf(expense, today)
      })
    );
    const openExpenses = summaryExpenses.filter(
      ({ status }) => status === 'PENDING' || status === 'OVERDUE'
    );
    const unpaidBillCount = openExpenses.length;
    const usage = cardLimitUsageOf(
      row.creditLimit === null ? null : row.creditLimit.toFixed(),
      openExpenses,
      row.currency
    );
    const statements = summarizeCardStatements({
      cycle: row,
      expenses: summaryExpenses,
      today
    });
    const currentMonth = formatCalendarMonth(today);
    const activeStatement = [...statements]
      .reverse()
      .find(({ status }) => status !== 'PAID');
    const selectedMonth =
      month ?? activeStatement?.month ?? statements[0]?.month ?? currentMonth;
    const selectedStart = parseCalendarMonth(selectedMonth) as Date;
    const selectedEnd = endOfMonth(selectedStart);
    const hasSelectedMonthExpenses = statements.some(
      (statement) => statement.month === selectedMonth
    );

    let items: Array<Expense> = [];

    if (hasSelectedMonthExpenses) {
      const selectedRows = await this.prismaClient.expense.findMany({
        where: {
          userId,
          creditCardId: id,
          cancelledAt: null,
          dueDate: { gte: selectedStart, lte: selectedEnd }
        },
        orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }]
      });
      const counts = await installmentCountsOf(this.prismaClient, [
        ...new Set(
          selectedRows.flatMap(({ installmentPlanId }) =>
            installmentPlanId === null ? [] : [installmentPlanId]
          )
        )
      ]);

      items = selectedRows.map((expense) =>
        toExpense(
          { ...expense, creditCard: row },
          today,
          expense.installmentPlanId === null
            ? null
            : (counts.get(expense.installmentPlanId) ?? null)
        )
      );
    }

    return {
      card: toCreditCard(row, unpaidBillCount, usage),
      statements,
      selectedMonth,
      items
    };
  }

  async payStatement(
    params: CreditCardRepository.PayStatementParams
  ): Promise<CreditCardRepository.PayStatementWrite> {
    const { id, userId, month, currency, paidOn, method, notes } = params;
    const monthStart = parseCalendarMonth(month) as Date;
    const monthEnd = endOfMonth(monthStart);

    return this.prismaClient.runSerializable<CreditCardRepository.PayStatementWrite>(
      async (transactionClient) => {
        const card = await transactionClient.creditCard.findFirst({
          where: { id, userId, deletedAt: null }
        });

        if (!card) return { outcome: 'not-found' };

        const expenses = await transactionClient.expense.findMany({
          where: {
            userId,
            creditCardId: id,
            ...OPEN_EXPENSE_WHERE,
            ...(currency !== undefined && { currency }),
            dueDate: { gte: monthStart, lte: monthEnd }
          },
          include: { payments: { where: { voidedAt: null } } },
          orderBy: [{ dueDate: 'asc' }, { id: 'asc' }]
        });

        if (expenses.length === 0) return { outcome: 'nothing-to-pay' };

        const paidEntries: Array<Record<'currency' | 'amount', string>> = [];

        for (const expense of expenses) {
          const outstanding = expense.amount.minus(expense.settledAmount);

          if (outstanding.lte(0)) continue;

          const write = await recordExpensePaymentInTx(transactionClient, {
            expense,
            userId,
            entry: {
              amount: outstanding.toFixed(),
              discount: '0',
              fees: '0',
              paidOn,
              method,
              notes
            }
          });

          if (write.outcome !== 'written') continue;

          paidEntries.push({
            currency: expense.currency,
            amount: write.payment.amount
          });
        }

        if (paidEntries.length === 0) return { outcome: 'nothing-to-pay' };

        const summary = summarizeStatementPayments(paidEntries);

        return {
          outcome: 'written',
          ...summary
        };
      }
    );
  }
}

namespace CreditCardRepository {
  export type GetByIdParams = Record<'id' | 'userId', string>;
  export type AddParams = Record<'userId' | 'name' | 'lastFourDigits', string> &
    Record<'brand', CardBrand> &
    Record<'closingDay' | 'dueDay', number> & {
      creditLimit?: string | null;
      currency?: string;
    };
  export type UpdateParams = GetByIdParams & Partial<Omit<AddParams, 'userId'>>;
  export type GetStatementsParams = GetByIdParams & {
    month?: CalendarMonth;
    today: Date;
  };
  export type PayStatementParams = GetByIdParams & {
    month: CalendarMonth;
    currency?: string;
    paidOn: Date;
    method: PaymentMethod | null;
    notes: string | null;
  };
  export type Write =
    | { outcome: 'written'; movedBills: number }
    | { outcome: 'not-found' }
    | { outcome: 'same-days' }
    | { outcome: 'imprecise-amount'; field: string };
  export type DeleteWrite = { outcome: 'written' } | { outcome: 'not-found' };
  export type PayStatementWrite =
    | {
        outcome: 'written';
        paidCount: number;
        currency: string | null;
        totalPaid: string | null;
        totalsByCurrency: Array<StatementCurrencyTotal>;
      }
    | { outcome: 'not-found' }
    | { outcome: 'nothing-to-pay' };
}
