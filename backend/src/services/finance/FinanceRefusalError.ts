import { FinanceMessages } from '@/config/Constants';
import type { FinanceRecordType } from '@/domain/models';
import { ConflictError, DomainError, ValidationError } from '@/errors';

export type FinanceRefusal =
  | { outcome: 'imprecise-amount'; field: string }
  | { outcome: 'due-before-kept'; lastKeptDueDate: string }
  | { outcome: 'effective-after-horizon'; latestEffectiveFrom: string }
  | {
      outcome:
        | 'already-settled'
        | 'below-settled'
        | 'cancelled'
        | 'card-method-mismatch'
        | 'card-not-found'
        | 'card-set-by-plan'
        | 'empty-payment'
        | 'end-before-paid-occurrence'
        | 'end-before-start'
        | 'end-before-today'
        | 'exceeds-outstanding'
        | 'has-payments'
        | 'managed-by-origin'
        | 'origin-cancelled'
        | 'split-too-small';
    };

const CANCELLED_MESSAGES = {
  EXPENSE: FinanceMessages.EXPENSE_CANCELLED,
  INSTALLMENT_PLAN: FinanceMessages.PLAN_CANCELLED,
  RECURRING_EXPENSE: FinanceMessages.SERIES_CANCELLED,
  INCOME_ENTRY: FinanceMessages.INCOME_CANCELLED,
  RECURRING_INCOME: FinanceMessages.RECURRING_INCOME_ALREADY_CANCELLED
} satisfies Record<FinanceRecordType, string>;

const HAS_PAYMENTS_MESSAGES = {
  EXPENSE: FinanceMessages.EXPENSE_HAS_PAYMENTS,
  INSTALLMENT_PLAN: FinanceMessages.PLAN_HAS_PAYMENTS,
  RECURRING_EXPENSE: FinanceMessages.SERIES_HAS_PAYMENTS,
  INCOME_ENTRY: FinanceMessages.INCOME_HAS_RECEIPT,
  RECURRING_INCOME: FinanceMessages.RECURRING_INCOME_HAS_RECEIPTS
} satisfies Record<FinanceRecordType, string>;

export const fieldError = (path: string, message: string) =>
  new ValidationError(message, [{ path, message }]);

export const financeRefusalError = (
  refusal: FinanceRefusal,
  recordType: FinanceRecordType
) => {
  switch (refusal.outcome) {
    case 'imprecise-amount':
      return fieldError(refusal.field, FinanceMessages.AMOUNT_PRECISION);
    case 'empty-payment':
      return fieldError('amount', FinanceMessages.PAYMENT_EMPTY);
    case 'end-before-start':
      return fieldError('endDate', FinanceMessages.END_BEFORE_START);
    case 'end-before-today':
      return fieldError('endDate', FinanceMessages.END_BEFORE_TODAY);
    case 'card-not-found':
      return fieldError('creditCardId', FinanceMessages.CREDIT_CARD_NOT_FOUND);
    case 'card-set-by-plan':
      return fieldError('creditCardId', FinanceMessages.CARD_SET_BY_PLAN);
    case 'card-method-mismatch':
      return fieldError(
        'paymentMethod',
        FinanceMessages.CARD_NEEDS_CREDIT_PAYMENT
      );
    case 'effective-after-horizon':
      return fieldError(
        'effectiveFrom',
        `${FinanceMessages.EFFECTIVE_FROM_AFTER_HORIZON} (${refusal.latestEffectiveFrom})`
      );
    case 'cancelled':
      return new ConflictError(CANCELLED_MESSAGES[recordType]);
    case 'has-payments':
      return new ConflictError(HAS_PAYMENTS_MESSAGES[recordType]);
    case 'already-settled':
      return new ConflictError(FinanceMessages.ALREADY_SETTLED);
    case 'origin-cancelled':
      return new ConflictError(FinanceMessages.EXPENSE_ORIGIN_CANCELLED);
    case 'end-before-paid-occurrence':
      return new ConflictError(FinanceMessages.END_BEFORE_PAID_OCCURRENCE);
    case 'below-settled':
      return new DomainError(FinanceMessages.AMOUNT_BELOW_SETTLED);
    case 'exceeds-outstanding':
      return new DomainError(FinanceMessages.PAYMENT_EXCEEDS_OUTSTANDING);
    case 'managed-by-origin':
      return new DomainError(FinanceMessages.EXPENSE_MANAGED_BY_ORIGIN);
    case 'split-too-small':
      return new DomainError(FinanceMessages.INSTALLMENT_SPLIT_TOO_SMALL);
    case 'due-before-kept':
      return new DomainError(
        `${FinanceMessages.RESCHEDULE_BEFORE_KEPT} (${refusal.lastKeptDueDate})`
      );
  }
};
