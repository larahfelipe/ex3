import type {
  ExpensePayment as ExpensePaymentRow,
  Expense as ExpenseRow,
  Prisma
} from '@prisma/client';

import { settleExpense } from '@/domain/ExpenseSettlement';
import type { ExpensePayment, PaymentMethod } from '@/domain/models';

import {
  impreciseFieldOf,
  recordFinanceEvent,
  toPayment
} from './FinanceRecords';

export type ExpensePaymentInput = {
  amount: string;
  discount: string;
  fees: string;
  paidOn: Date;
  method: PaymentMethod | null;
  notes: string | null;
};

export type PayableExpense = Pick<
  ExpenseRow,
  'id' | 'amount' | 'currency' | 'cancelledAt' | 'settledOn'
> & {
  payments: ReadonlyArray<
    Pick<ExpensePaymentRow, 'amount' | 'discount' | 'paidOn' | 'voidedAt'>
  >;
};

export type RecordExpensePaymentOutcome =
  | { outcome: 'written'; payment: ExpensePayment }
  | { outcome: 'cancelled' }
  | { outcome: 'already-settled' }
  | { outcome: 'imprecise-amount'; field: string }
  | { outcome: 'exceeds-outstanding' };

export const recordExpensePaymentInTx = async (
  transactionClient: Prisma.TransactionClient,
  params: {
    expense: PayableExpense;
    userId: string;
    entry: ExpensePaymentInput;
  }
): Promise<RecordExpensePaymentOutcome> => {
  const { expense, userId, entry } = params;

  if (expense.cancelledAt !== null) return { outcome: 'cancelled' };
  if (expense.settledOn !== null) return { outcome: 'already-settled' };

  const impreciseField = impreciseFieldOf(
    { amount: entry.amount, discount: entry.discount, fees: entry.fees },
    expense.currency
  );

  if (impreciseField !== null)
    return { outcome: 'imprecise-amount', field: impreciseField };

  const settlement = settleExpense(expense.amount, [
    ...expense.payments,
    { ...entry, voidedAt: null }
  ]);

  if (settlement.outcome === 'over-settled')
    return { outcome: 'exceeds-outstanding' };

  const payment = await transactionClient.expensePayment.create({
    data: { ...entry, expenseId: expense.id, userId }
  });

  await transactionClient.expense.update({
    where: { id: expense.id },
    data: {
      settledAmount: settlement.settledAmount,
      settledOn: settlement.settledOn
    }
  });

  await recordFinanceEvent(transactionClient, {
    userId,
    recordType: 'EXPENSE',
    recordId: expense.id,
    type: 'PAYMENT_RECORDED',
    changes: { paymentId: payment.id, ...entry }
  });

  return { outcome: 'written', payment: toPayment(payment) };
};
