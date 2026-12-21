import type { InstrumentType, PositionDetail } from '@/app/api/v1/portfolio';
import type {
  ListedTransaction,
  TransactionType
} from '@/app/api/v1/transactions';
import { TRANSACTION_TYPES, UNIT_PRICE_DECIMALS } from '@/common/constants';
import { currencyFractionDigits } from '@/common/utils';
import type { Format } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import { decimalLimitsIssueOf, typedAmountIssueOf } from '@/lib/amount-issues';
import { calendarDayOf, instantOfCalendarDay } from '@/lib/dates';
import {
  isNonzeroDecimal,
  isStorableDecimal,
  roundDecimal
} from '@/lib/decimal';
import { isReverseSplitFactor } from '@/lib/transaction-effect';
import * as z from '@/lib/zod';
import type { Maybe } from '@/types';

export type TransactionFormTarget =
  | { kind: 'create'; symbol: string; currency: string }
  | { kind: 'edit'; transaction: ListedTransaction };

export type TransactionDraft = z.output<
  ReturnType<typeof transactionFormSchemaFor>
>;

export type TransactionFormInput = z.input<
  ReturnType<typeof transactionFormSchemaFor>
>;

export type TransactionFormField = keyof TransactionFormInput;

export type TransactionDetail = (typeof TRANSACTION_DETAILS)[number];

export const BROKER_MAX_LENGTH = 60;
export const NOTES_MAX_LENGTH = 500;

export const TRANSACTION_DETAILS = [
  'fees',
  'taxes',
  'broker',
  'notes'
] as const satisfies ReadonlyArray<TransactionFormField>;

export const isTradedAtMarket = (type: TransactionType) =>
  type === 'BUY' || type === 'SELL';

const allowsZeroUnitPrice = (type: TransactionType) =>
  type === 'BONUS' || type === 'SPLIT' || type === 'TRANSFER_OUT';

export const isQuantityOfHeldUnits = (type: TransactionType) =>
  type !== 'BUY' &&
  type !== 'BONUS' &&
  type !== 'SPLIT' &&
  type !== 'TRANSFER_IN';

export const hasWithheldTax = (type: TransactionType) => type === 'JCP';

const quantityFieldFor = (t: Translator<'validation'>, format: Format) =>
  z
    .string()
    .trim()
    .min(1, t('quantity.required'))
    .transform((text, ctx) => {
      const reading = format.readDecimal(text);

      if (reading.outcome !== 'read') {
        ctx.addIssue({
          code: 'custom',
          message: typedAmountIssueOf(reading, t, format)
        });

        return z.NEVER;
      }

      if (!isNonzeroDecimal(reading.value)) {
        ctx.addIssue({
          code: 'custom',
          message: t('quantity.notPositive')
        });

        return z.NEVER;
      }

      return reading.value;
    });

const chargeFieldFor = (t: Translator<'validation'>) =>
  z
    .string()
    .transform((value) => (value === '' ? '0' : value))
    .refine(isStorableDecimal, decimalLimitsIssueOf(t));

const optionalTextFieldFor = (t: Translator<'validation'>, max: number) =>
  z
    .string()
    .trim()
    .max(max, t('text.tooLong', { max }))
    .transform((value) => (value === '' ? null : value));

const unitPriceIssueOf = (
  type: TransactionType,
  unitPrice: string,
  t: Translator<'validation'>
) => {
  if (unitPrice === '') return t('amount.required');
  if (!isStorableDecimal(unitPrice)) return decimalLimitsIssueOf(t);
  if (!allowsZeroUnitPrice(type) && !isNonzeroDecimal(unitPrice))
    return t('amount.notPositive');

  return null;
};

export const unitPriceDecimalsOf = (
  instrumentType: Maybe<InstrumentType>,
  currency: string
) =>
  Math.max(
    currencyFractionDigits(currency),
    (instrumentType && UNIT_PRICE_DECIMALS[instrumentType]) ?? 0
  );

export const marketUnitPriceOf = (
  position: Maybe<PositionDetail>,
  currency: string,
  decimals: number
) => {
  const marketPrice =
    position?.baseCurrency === currency ? position.marketPrice : undefined;

  if (marketPrice === undefined || !isNonzeroDecimal(marketPrice)) return null;

  const rounded = roundDecimal(marketPrice, decimals);

  return isNonzeroDecimal(rounded) ? rounded : marketPrice;
};

export const marketPriceHintOf = (
  quote: PositionDetail['quote'],
  t: Translator<'transactions.form'>,
  { formatQuoteTime }: Format
) =>
  quote === undefined
    ? t('marketPrice')
    : t('marketPriceAsOf', { time: formatQuoteTime(quote.timestamp) });

export const steppableQuantityOf = (
  quantity: string,
  { readDecimal }: Format
) => {
  if (quantity.trim() === '') return '0';

  const reading = readDecimal(quantity);

  return reading.outcome === 'read' ? reading.value : null;
};

export const transactionFormSchemaFor = (
  t: Translator<'validation'>,
  format: Format
) =>
  z
    .object({
      type: z.enum(TRANSACTION_TYPES),
      quantity: quantityFieldFor(t, format),
      unitPrice: z.string(),
      fractionProceeds: z.string(),
      fees: chargeFieldFor(t),
      taxes: chargeFieldFor(t),
      executionDay: z.string().min(1, t('day.required')),
      broker: optionalTextFieldFor(t, BROKER_MAX_LENGTH),
      notes: optionalTextFieldFor(t, NOTES_MAX_LENGTH)
    })
    .superRefine(({ type, unitPrice, fractionProceeds }, ctx) => {
      if (type === 'SPLIT') {
        if (fractionProceeds !== '' && !isStorableDecimal(fractionProceeds))
          ctx.addIssue({
            code: 'custom',
            path: ['fractionProceeds'],
            message: decimalLimitsIssueOf(t)
          });

        return;
      }

      const message = unitPriceIssueOf(type, unitPrice, t);

      if (message !== null)
        ctx.addIssue({ code: 'custom', path: ['unitPrice'], message });
    })
    .transform(({ executionDay, fractionProceeds, ...entry }, ctx) => {
      const executedAt = instantOfCalendarDay(executionDay);

      if (executedAt === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['executionDay'],
          message: t('day.invalid')
        });

        return z.NEVER;
      }

      if (entry.type === 'SPLIT') {
        const hasProceeds =
          isReverseSplitFactor(entry.quantity) &&
          fractionProceeds !== '' &&
          isNonzeroDecimal(fractionProceeds);

        return {
          ...entry,
          unitPrice: '0',
          ...(hasProceeds ? { fractionProceeds } : {}),
          executedAt
        };
      }

      return { ...entry, executedAt };
    });

const TRANSACTION_FORM_FIELDS = [
  'type',
  'quantity',
  'unitPrice',
  'fractionProceeds',
  'fees',
  'taxes',
  'executionDay',
  'broker',
  'notes'
] as const satisfies ReadonlyArray<TransactionFormField>;

export const EMPTY_TRANSACTION_FORM: TransactionFormInput = {
  type: 'BUY',
  quantity: '',
  unitPrice: '',
  fractionProceeds: '',
  fees: '',
  taxes: '',
  executionDay: '',
  broker: '',
  notes: ''
};

const isTransactionFormField = (path: string): path is TransactionFormField =>
  TRANSACTION_FORM_FIELDS.some((field) => field === path);

export const formFieldOf = (path: string) => {
  if (path === 'executedAt') return 'executionDay';

  return isTransactionFormField(path) ? path : undefined;
};

export const toTransactionFormValues = (
  {
    type,
    quantity,
    unitPrice,
    fees,
    taxes,
    executedAt,
    broker,
    notes
  }: ListedTransaction,
  { decimalInputTextOf }: Format
): TransactionFormInput => {
  const isReverseSplit = type === 'SPLIT' && isReverseSplitFactor(quantity);

  return {
    type,
    quantity: decimalInputTextOf(quantity),
    unitPrice: isReverseSplit ? '0' : unitPrice,
    fractionProceeds:
      isReverseSplit && isNonzeroDecimal(unitPrice) ? unitPrice : '',
    fees: isNonzeroDecimal(fees) ? fees : '',
    taxes: isNonzeroDecimal(taxes) ? taxes : '',
    executionDay: calendarDayOf(executedAt),
    broker: broker ?? '',
    notes: notes ?? ''
  };
};

export const shownDetailsOf = (
  target: TransactionFormTarget
): ReadonlySet<TransactionDetail> => {
  if (target.kind === 'create') return new Set();

  const { type, fees, taxes, broker, notes } = target.transaction;

  const hasDetail: Record<TransactionDetail, boolean> = {
    fees: isNonzeroDecimal(fees),
    taxes: isNonzeroDecimal(taxes) || hasWithheldTax(type),
    broker: broker !== null,
    notes: notes !== null
  };

  return new Set(TRANSACTION_DETAILS.filter((detail) => hasDetail[detail]));
};
