import { Prisma } from '@prisma/client';
import { z } from 'zod';

import { TransactionTypes } from '@/config/Constants';

import { boundedTextSchema } from '../BoundedTextSchema';
import { currencyCodeSchema } from '../CurrencyCodeSchema';
import {
  decimalSchema,
  NONZERO_DIGIT,
  positiveDecimalSchema
} from '../DecimalSchema';
import { TransactionTypeSchema } from './TransactionTypeSchema';

const BROKER_MAX_LENGTH = 60;
const NOTES_MAX_LENGTH = 500;
const ONE = new Prisma.Decimal(1);

export const TransactionBrokerSchema = boundedTextSchema(
  'Transaction broker',
  BROKER_MAX_LENGTH
);

export const ExecutionTimeSchema = z.iso
  .datetime({
    offset: true,
    error:
      'Transaction execution time must be an ISO 8601 date-time with a time zone'
  })
  .transform((value) => new Date(value));

export const TransactionEntrySchema = z.object({
  type: TransactionTypeSchema,
  quantity: positiveDecimalSchema('Transaction quantity'),
  unitPrice: decimalSchema('Transaction unit price').optional(),
  fractionProceeds: decimalSchema('Fraction auction proceeds').optional(),
  fees: decimalSchema('Transaction fees').default('0'),
  taxes: decimalSchema('Transaction taxes').default('0'),
  currency: currencyCodeSchema('Transaction currency'),
  executedAt: ExecutionTimeSchema,
  broker: TransactionBrokerSchema.nullable().default(null),
  notes: boundedTextSchema('Transaction notes', NOTES_MAX_LENGTH)
    .nullable()
    .default(null)
});

const ZERO_PRICE_ALLOWED = new Set<string>([
  TransactionTypes.BONUS,
  TransactionTypes.SPLIT,
  TransactionTypes.TRANSFER_OUT
]);

export const requireUnitPriceUnlessZeroPriceAllowed = (
  {
    type,
    quantity,
    unitPrice,
    fractionProceeds
  }: Pick<
    z.output<typeof TransactionEntrySchema>,
    'type' | 'quantity' | 'unitPrice' | 'fractionProceeds'
  >,
  ctx: z.RefinementCtx
) => {
  if (type === TransactionTypes.SPLIT) {
    const isReverseSplit = new Prisma.Decimal(quantity).lt(ONE);

    if (fractionProceeds !== undefined && !isReverseSplit) {
      ctx.addIssue({
        code: 'custom',
        path: ['fractionProceeds'],
        message: 'Fraction auction proceeds are only allowed on reverse splits'
      });

      return;
    }

    if (
      !isReverseSplit &&
      unitPrice !== undefined &&
      NONZERO_DIGIT.test(unitPrice)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['unitPrice'],
        message: 'Forward splits must have unit price equal to zero'
      });

      return;
    }

    if (
      isReverseSplit &&
      fractionProceeds !== undefined &&
      unitPrice !== undefined &&
      NONZERO_DIGIT.test(unitPrice) &&
      !new Prisma.Decimal(unitPrice).eq(fractionProceeds)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['fractionProceeds'],
        message:
          'Provide either unitPrice or fractionProceeds for reverse split proceeds, not conflicting values'
      });
    }

    return;
  }

  if (fractionProceeds !== undefined)
    ctx.addIssue({
      code: 'custom',
      path: ['fractionProceeds'],
      message: 'Fraction auction proceeds are only allowed on reverse splits'
    });

  if (unitPrice === undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['unitPrice'],
      message: 'Transaction unit price is required'
    });

    return;
  }

  if (!ZERO_PRICE_ALLOWED.has(type) && !NONZERO_DIGIT.test(unitPrice))
    ctx.addIssue({
      code: 'custom',
      path: ['unitPrice'],
      message: 'Transaction unit price must be greater than zero'
    });
};

export const normalizeTransactionEntry = <
  T extends { unitPrice?: string; fractionProceeds?: string }
>({
  fractionProceeds,
  unitPrice,
  ...rest
}: T): Omit<T, 'fractionProceeds' | 'unitPrice'> & { unitPrice: string } => ({
  ...rest,
  unitPrice: fractionProceeds ?? unitPrice ?? '0'
});
